// Rasgueos para probar el detector de acordes sin micrófono: guitarra real (muestras CC0 del MP3 de la app,
// reafinadas como hace el motor de sonido) o cuerdas sintetizadas (Karplus-Strong), a 48 kHz.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { GTR_OPEN_MIDI, CHORD_SHAPES_GUITAR } from '../src/music/voicings';
import type { SampleManifest } from '../src/audio/guitar';
import { karplusStrong } from '../src/audio/synth';
import { AnalyserSim } from './analyserSim';
import { DEFAULT_OPTIONS, HitTracker, spectrumToChroma, type ChordDetectorOptions, type ChordEvaluation } from '../src/audio/ChordDetector';

export const SR = 48000;
const MAN = JSON.parse(readFileSync(new URL('../public/audio/guitar-steel.json', import.meta.url), 'utf8')) as SampleManifest;

export const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

let sprite: Float32Array | null = null;
function spriteData(): Float32Array {
  if (!sprite) {
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL('../public/audio/guitar-steel.mp3', import.meta.url).pathname, '-ac', '1', '-ar', String(MAN.rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    sprite = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  }
  return sprite;
}

// Elección de muestra como la del motor (src/audio/guitar.ts, pickSample: la más cercana de la cuerda, reafinada),
// con la capa fuerte desde 0,8 en la escala de intensidad de estas pruebas. Copiada porque ese módulo lee
// import.meta.env de Vite y este archivo también se ejecuta fuera de Vite (tools/qa/chord-wav.ts).
function pickSample(man: SampleManifest, string: number, midi: number, velocity: number) {
  const layer = velocity >= 0.8 ? 'hard' : 'mid';
  let best: SampleManifest['samples'][number] | null = null;
  for (const s of man.samples) if (s.string === string && s.layer === layer && (!best || Math.abs(s.midi - midi) < Math.abs(best.midi - midi))) best = s;
  return best ? { sample: best, rate: Math.pow(2, (midi - best.midi) / 12) } : null;
}

/** Una nota de guitarra real (muestra más cercana reafinada) a SR, con `cents` de desafinación. */
function sampledNote(string: number, midi: number, velocity: number, cents: number, seconds: number): Float32Array {
  const pick = pickSample(MAN, string, midi, velocity)!;
  const x = spriteData();
  const start = (MAN.lead + pick.sample.at) * MAN.rate;
  const step = pick.rate * Math.pow(2, cents / 1200) * (MAN.rate / SR);
  const n = Math.min(Math.floor(seconds * SR), Math.floor((MAN.slot * MAN.rate) / step) - 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = start + i * step, k = Math.floor(p), f = p - k; out[i] = (x[k]! * (1 - f) + x[k + 1]! * f) * velocity; }
  return out;
}

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }

export interface RenderOpts { source: 'samples' | 'synth'; velocity?: number; cents?: number; noise?: number; gap?: number; strumMs?: number }

/** Secuencia de rasgueos (abajo, de la 6ª a la 1ª) separados `gap` s, empezando en 0,5 s. */
export function renderStrums(chords: string[], o: RenderOpts): { x: Float32Array; onsets: number[] } {
  const gap = o.gap ?? 1.2, vel = o.velocity ?? 0.7, cents = o.cents ?? 0, strum = (o.strumMs ?? 12) / 1000;
  const x = new Float32Array(Math.round(SR * (1 + chords.length * gap)));
  const onsets: number[] = [];
  const rand = rng(7);
  chords.forEach((ch, idx) => {
    const t0 = 0.5 + idx * gap; onsets.push(t0);
    const stop = Math.round(SR * (t0 + gap - 0.03)); // se apaga antes del siguiente rasgueo
    let i = 0;
    CHORD_SHAPES_GUITAR[ch]!.forEach((fret, s) => {
      if (fret < 0) return;
      const midi = GTR_OPEN_MIDI[s]! + fret;
      const note = o.source === 'samples'
        ? sampledNote(s, midi, vel, cents, gap)
        : karplusStrong(440 * Math.pow(2, (midi - 69 + cents / 100) / 12), SR, gap, rand).map((v) => v * vel * 0.3);
      const off = Math.round(SR * (t0 + i++ * strum));
      for (let n = 0; n < note.length && off + n < stop; n++) x[off + n]! += note[n]! * Math.min(1, (stop - off - n) / (SR * 0.03));
    });
  });
  if (o.noise) for (let n = 0; n < x.length; n++) x[n]! += (rand() * 2 - 1) * o.noise;
  return { x, onsets };
}

/** Recorre la señal como el juego: un frame cada 1/60 s, AnalyserNode simulado, RMS corto de 21 ms y HitTracker. */
export function runDetector(x: Float32Array, target: (t: number) => string, opts: Partial<ChordDetectorOptions> = {}, gateDb = -60): (ChordEvaluation & { t: number })[] {
  const o = { ...DEFAULT_OPTIONS, ...opts };
  const an = new AnalyserSim(o.fftSize, 0.2);
  const tr = new HitTracker(o); tr.gateDb = gateDb;
  const db = new Float32Array(o.fftSize / 2), chroma = new Float32Array(12);
  const short = Math.round(SR * 0.021);
  const out: (ChordEvaluation & { t: number })[] = [];
  for (let t = 0.05; t < x.length / SR; t += 1 / 60) {
    const end = Math.round(t * SR);
    const rms = an.frame(x, end, db);
    let s = 0; for (let i = end - short; i < end; i++) { const v = i >= 0 ? x[i]! : 0; s += v * v; }
    tr.setTarget(target(t));
    spectrumToChroma(db, SR, o.fftSize, chroma, o);
    out.push({ ...tr.step(t, rms, chroma, Math.sqrt(s / short)), chroma: chroma.slice(), t });
  }
  return out;
}
