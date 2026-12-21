// Técnicas de punteo para la lección de Teoría: hammer-on, pull-off, slide, bending y vibrato.
// Suenan con la guitarra grabada (eléctrica limpia, o la clásica si aún no ha llegado): una sola púa y la
// afinación de esa misma nota cambia sobre la marcha (playbackRate), como cuando el dedo cambia la nota sin volver a pulsar.
import { electricGtr, nylonGtr, type SpriteSampler } from './sampler';
import { ensureAudio, playAcousticString } from './synth';

export type Technique = 'hammer' | 'pull' | 'slide' | 'bend' | 'vibrato';
type Move = { at: number; semis: number; ramp?: number };
/** Cada técnica: nota de partida (MIDI, 3ª cuerda), duración y cambios de afinación respecto a ella. */
const SHAPES: Record<Technique, { midi: number; dur: number; moves: Move[]; vib?: [number, number] }> = {
  hammer: { midi: 60, dur: 1.1, moves: [{ at: 0.35, semis: 2 }] },               // traste 5 → 7 sin púa
  pull: { midi: 62, dur: 1.1, moves: [{ at: 0.35, semis: -2 }] },                // traste 7 → 5 tirando de la cuerda
  slide: { midi: 60, dur: 1.2, moves: [{ at: 0.35, semis: 4, ramp: 0.14 }] },     // traste 5 → 9 deslizando
  bend: { midi: 62, dur: 1.8, moves: [{ at: 0.3, semis: 2, ramp: 0.2 }, { at: 1.05, semis: 0, ramp: 0.2 }] }, // sube un tono y vuelve
  vibrato: { midi: 64, dur: 1.6, moves: [], vib: [0.25, 0.35] },                 // ±0,35 semitonos a 5,5 Hz
};
let last: AudioBufferSourceNode | null = null;

export async function playTechnique(kind: Technique): Promise<void> {
  const c = ensureAudio(); if (!c) return;
  const sh = SHAPES[kind];
  try { last?.stop(); } catch { /* ya parada */ }
  let s: SpriteSampler | null = null;
  for (const x of [electricGtr, nylonGtr]) if (await x.ready(c, 2500)) { s = x; break; }
  const t = c.currentTime + 0.05;
  if (!s) { // sin muestras: dos notas sueltas que al menos marcan el cambio
    playAcousticString(440 * Math.pow(2, (sh.midi - 69) / 12), sh.dur, 0, 0.12);
    const m = sh.moves[0]; if (m) playAcousticString(440 * Math.pow(2, (sh.midi + m.semis - 69) / 12), sh.dur - m.at, m.at, 0.09);
    return;
  }
  const out = c.createGain(); out.gain.value = 1; out.connect(c.destination);
  // La nota dura más de la cuenta: al subir la afinación la muestra se consume más rápido.
  const src = s.note(c, t, sh.midi, 0.55, sh.dur, out, 0.25); if (!src) return;
  last = src;
  const r0 = src.playbackRate.value, p = src.playbackRate;
  p.setValueAtTime(r0, t);
  let cur = r0;
  for (const m of sh.moves) {
    const r = r0 * Math.pow(2, m.semis / 12);
    if (m.ramp) { p.setValueAtTime(cur, t + m.at); p.linearRampToValueAtTime(r, t + m.at + m.ramp); }
    else p.setValueAtTime(r, t + m.at);
    cur = r;
  }
  if (sh.vib) {
    const [start, depth] = sh.vib, len = sh.dur - start, n = Math.max(2, Math.round(len * 200));
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const tt = (i / n) * len, env = Math.min(1, tt / 0.3); curve[i] = r0 * Math.pow(2, (depth * env * Math.sin(2 * Math.PI * 5.5 * tt)) / 12); }
    p.setValueCurveAtTime(curve, t + start, len);
  }
  // Pull-off: la cuerda «salta» un poco al soltarla.
  if (kind === 'pull') { out.gain.setValueAtTime(1, t + 0.35); out.gain.linearRampToValueAtTime(1.25, t + 0.36); out.gain.setTargetAtTime(1, t + 0.37, 0.05); }
}
