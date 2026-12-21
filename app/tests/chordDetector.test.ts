// Detector de acordes por micrófono (verificación de hipótesis): DSP, decisión por frames y rasgueos reales.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OPTIONS, HitTracker, binRange, bestRival, chordTemplate, cosineSimilarity, judgeTiming, parseChord,
  spectrumToChroma, type ChordEvaluation,
} from '../src/audio/ChordDetector';
import { AnalyserSim } from './analyserSim';
import { SR, hasFfmpeg, renderStrums, runDetector } from './chordRender';

const CHORDS = ['C', 'D', 'E', 'G', 'A', 'Am', 'Em', 'Dm'];
// Ruido de fondo de las pruebas: 0,003 de pico (≈ −55 dBFS RMS); la puerta, como tras calibrar: ruido + 10 dB.
const GATE = -45;
const hitsOf = (frames: (ChordEvaluation & { t: number })[]) => frames.filter((f) => f.justHit);
/** Índice del rasgueo que suena en el instante t. */
const strumAt = (onsets: number[], t: number) => { let i = 0; while (i + 1 < onsets.length && t >= onsets[i + 1]!) i++; return i; };

describe('plantillas y medidas', () => {
  it('reconoce los nombres de acorde', () => {
    expect(parseChord('C')).toMatchObject({ root: 0, quality: '' });
    expect(parseChord('Am')).toMatchObject({ root: 9, quality: 'm', name: 'Am' });
    expect(parseChord('F#m')).toMatchObject({ root: 6, quality: 'm' });
    expect(parseChord('Bb7')).toMatchObject({ root: 10, quality: '7', name: 'A#7' });
    expect(parseChord('Em7')).toMatchObject({ root: 4, quality: 'm7' });
    expect(parseChord('Cmaj7')).toMatchObject({ root: 0, quality: 'maj7' });
    expect(parseChord('H')).toBeNull();
    expect(() => chordTemplate('Xyz')).toThrow();
  });

  it('plantilla: tónica > tercera > quinta > resto (negativo) y norma 1', () => {
    const t = chordTemplate('Am'); // A C E
    expect(t[9]!).toBeGreaterThan(t[0]!);
    expect(t[0]!).toBeGreaterThan(t[4]!);
    expect(t[4]!).toBeGreaterThan(0);
    expect(t[2]!).toBeLessThan(0);
    expect(t.reduce((s, v) => s + v * v, 0)).toBeCloseTo(1, 5);
  });

  it('similitud de coseno entre 0 y 1', () => {
    const a = chordTemplate('C');
    expect(cosineSimilarity(a, a)).toBeCloseTo(1, 5);
    expect(cosineSimilarity(new Float32Array(12), a)).toBe(0);
    expect(cosineSimilarity(chordTemplate('C'), chordTemplate('F#'))).toBe(0); // sin notas comunes: negativo → 0
  });

  it('rango de bins de 75 a 1300 Hz con fftSize 4096 a 48 kHz', () => {
    const [k0, k1] = binRange(48000, 4096, 75, 1300);
    expect(k0 * 48000 / 4096).toBeLessThanOrEqual(75);
    expect(k1 * 48000 / 4096).toBeGreaterThanOrEqual(1300);
    expect(k1).toBeLessThan(2048);
  });

  it('ventanas de tiempo ±120 ms (great) y ±220 ms (good)', () => {
    expect(judgeTiming(10.1, 10)).toBe('great');
    expect(judgeTiming(9.88, 10)).toBe('great');
    expect(judgeTiming(10.2, 10)).toBe('good');
    expect(judgeTiming(9.75, 10)).toBe('miss');
  });
});

describe('espectro → cromagrama', () => {
  /** Espectro simulado de una suma de senos (frecuencia, amplitud). */
  const spectrumOf = (tones: [number, number][]) => {
    const x = new Float32Array(8192);
    for (let n = 0; n < x.length; n++) for (const [f, a] of tones) x[n]! += a * Math.sin((2 * Math.PI * f * n) / SR);
    const db = new Float32Array(2048);
    new AnalyserSim(4096, 0).frame(x, x.length, db);
    return db;
  };

  it('afina los picos graves aunque un bin mida más de un semitono (Mi2 82 Hz frente a Fa2 87 Hz)', () => {
    for (const [f, pc] of [[82.41, 4], [87.31, 5], [110, 9], [146.83, 2]] as const) {
      const c = spectrumToChroma(spectrumOf([[f, 0.5]]), SR, 4096, new Float32Array(12));
      expect(c.indexOf(Math.max(...c)), `${f} Hz`).toBe(pc);
    }
  });

  it('ignora lo que queda fuera de 75-1300 Hz', () => {
    const c = spectrumToChroma(spectrumOf([[50, 0.8], [2000, 0.8], [220, 0.05]]), SR, 4096, new Float32Array(12));
    expect(c.indexOf(Math.max(...c))).toBe(9); // solo cuenta el La3 (220 Hz)
  });

  it('los bajos pesan más: la misma nota grave que aguda aporta bassWeight veces más', () => {
    const c = spectrumToChroma(spectrumOf([[130.81, 0.3], [659.26, 0.3]]), SR, 4096, new Float32Array(12)); // Do3 y Mi5
    expect(c[0]! / c[4]!).toBeGreaterThan(DEFAULT_OPTIONS.bassWeight * 0.8);
    const flat = spectrumToChroma(spectrumOf([[130.81, 0.3], [659.26, 0.3]]), SR, 4096, new Float32Array(12), { ...DEFAULT_OPTIONS, bassWeight: 1 });
    expect(flat[0]! / flat[4]!).toBeLessThan(1.3);
  });

  it('normaliza L2 y no reserva memoria nueva en cada frame (escribe en el buffer dado)', () => {
    const out = new Float32Array(12);
    const r = spectrumToChroma(spectrumOf([[196, 0.3], [246.94, 0.3], [293.66, 0.3]]), SR, 4096, out);
    expect(r).toBe(out);
    expect(out.reduce((s, v) => s + v * v, 0)).toBeCloseTo(1, 4);
  });
});

describe('decisión por frames (HitTracker)', () => {
  const G = (() => { const c = new Float32Array(12); c[7] = 1; c[11] = 0.7; c[2] = 0.8; let n = 0; c.forEach((v) => (n += v * v)); return c.map((v) => v / Math.sqrt(n)); })();
  /** Simula: silencio, golpe en t0, acorde estable después. */
  const run = (opts = {}, chord = G, target = 'G', frames = 40, dt = 1 / 60) => {
    const tr = new HitTracker({ ...DEFAULT_OPTIONS, ...opts }); tr.gateDb = -60; tr.setTarget(target);
    const res: ReturnType<HitTracker['step']>[] = [];
    for (let i = 0; i < frames; i++) {
      const t = 1 + i * dt;
      const on = i >= 5;
      res.push(tr.step(t, on ? 0.1 : 0.0001, chord, on ? 0.1 : 0.0001));
    }
    return res;
  };

  it('silencio bajo la puerta: sin puntuación', () => {
    const r = run();
    expect(r.slice(0, 5).every((f) => f.state === 'silence' && f.score === 0 && f.quality === 'none')).toBe(true);
  });

  it('enmascara el ataque de la púa (50 ms) y luego confirma tras 3 frames y ≥ 60 ms', () => {
    const r = run();
    const t0 = 1 + 5 / 60;
    const attack = r.filter((f) => f.state === 'attack');
    expect(attack.length).toBeGreaterThanOrEqual(2);
    expect(attack.length).toBeLessThanOrEqual(4);
    const first = r.findIndex((f) => f.justHit);
    const firstAnalyzing = r.findIndex((f) => f.state === 'analyzing');
    expect(first - firstAnalyzing).toBe(4); // 3 frames no bastan a 60 fps (50 ms): hacen falta ≥ 60 ms
    expect(r[first]!.quality).toBe('perfect');
    expect(r[first]!.timestamp).toBeCloseTo(t0, 5); // el momento del golpe, no el de la confirmación
  });

  it('un solo acierto por rasgueo, aunque el acorde siga sonando', () => {
    expect(run({}, G, 'G', 120).filter((f) => f.justHit)).toHaveLength(1);
  });

  it('latencyOffsetMs adelanta el momento del rasgueo', () => {
    const r = run({ latencyOffsetMs: 80 });
    expect(r.find((f) => f.justHit)!.timestamp).toBeCloseTo(1 + 5 / 60 - 0.08, 5);
  });

  it('no confirma otro acorde (Em comparte G y B con G)', () => {
    expect(run({}, G, 'Em').some((f) => f.isHit)).toBe(false);
    expect(run({}, G, 'C').some((f) => f.isHit)).toBe(false);
  });

  it('sin rasgueo nuevo no hay acierto: dejar sonar un acorde cuando el juego pide otro no puntúa', () => {
    const tr = new HitTracker({ ...DEFAULT_OPTIONS }); tr.gateDb = -60;
    let t = 1; const frame = (target: string, on = true) => { tr.setTarget(target); const r = tr.step(t, on ? 0.1 : 0.0001, G, on ? 0.1 : 0.0001); t += 1 / 60; return r; };
    for (let i = 0; i < 5; i++) frame('Em', false);
    const first: boolean[] = []; for (let i = 0; i < 60; i++) first.push(frame('Em').justHit); // G sonando, el juego pide Em: nada
    expect(first.some(Boolean)).toBe(false);
    const late: boolean[] = []; for (let i = 0; i < 30; i++) late.push(frame('G').justHit); // a 1 s del golpe pide G: ya no vale
    expect(late.some(Boolean)).toBe(false);
    const tr2 = new HitTracker({ ...DEFAULT_OPTIONS, requireOnset: false }); tr2.gateDb = -60; tr2.setTarget('G');
    expect(Array.from({ length: 10 }, (_, i) => tr2.step(5 + i / 60, 0.1, G, 0.1).justHit).some(Boolean)).toBe(true);
  });

  it('el rival más parecido de un G es Em o Bm, nunca el propio G; G7 no tiene G como rival', () => {
    const r = bestRival(G, 'G');
    expect(r.chord).not.toBe('G');
    expect(bestRival(G, 'G7').chord).not.toBe('G');
  });
});

// Rasgueos con cuerdas sintetizadas (no necesitan ffmpeg).
describe('rasgueos sintetizados', () => {
  it('detecta los 8 acordes en su momento y no da aciertos a ningún otro', () => {
    const { x, onsets } = renderStrums(CHORDS, { source: 'synth', noise: 0.003 });
    const right = hitsOf(runDetector(x, (t) => CHORDS[strumAt(onsets, t)]!, {}, GATE));
    expect(right.map((h) => CHORDS[strumAt(onsets, h.t)])).toEqual(CHORDS);
    for (const target of CHORDS) {
      const wrong = hitsOf(runDetector(x, () => target, {}, GATE)).filter((h) => CHORDS[strumAt(onsets, h.t)] !== target);
      expect(wrong.map((h) => `${CHORDS[strumAt(onsets, h.t)]}→${target}`)).toEqual([]);
    }
  }, 60_000);
});

// Guitarra acústica real (muestras CC0 de la app): tres intensidades, afinada y desafinada 20 cents, con y sin ruido.
describe.skipIf(!hasFfmpeg)('rasgueos de guitarra real', () => {
  const cases = [0.35, 0.7, 1].flatMap((velocity) => [0, 20, -30].map((cents) => ({ velocity, cents })));
  for (const { velocity, cents } of cases) {
    it(`intensidad ${velocity}, ${cents} cents: los 16 rasgueos, una vez cada uno, en ±40 ms; ningún falso positivo`, () => {
      const seq = [...CHORDS, ...CHORDS.slice().reverse()];
      const { x, onsets } = renderStrums(seq, { source: 'samples', velocity, cents, noise: 0.003 });
      const hits = hitsOf(runDetector(x, (t) => seq[strumAt(onsets, t)]!, {}, GATE));
      expect(hits.map((h) => strumAt(onsets, h.t))).toEqual(seq.map((_, i) => i));
      for (const h of hits) {
        const i = strumAt(onsets, h.t);
        expect(Math.abs(h.timestamp - onsets[i]!) * 1000, seq[i]).toBeLessThan(40);
        expect(h.t - onsets[i]!, `${seq[i]} confirmación`).toBeLessThan(0.45);
      }
      for (const target of CHORDS) {
        const wrong = hitsOf(runDetector(x, () => target, {}, GATE)).filter((h) => seq[strumAt(onsets, h.t)] !== target);
        expect(wrong.map((h) => `${seq[strumAt(onsets, h.t)]}→${target}`)).toEqual([]);
      }
    }, 60_000); // decodifica el MP3 la primera vez; en GitHub es más lento
  }

  it('ruido fuerte y palmas sin guitarra: ningún acierto', () => {
    const x = new Float32Array(SR * 4);
    let seed = 3; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 * 2 - 1; };
    for (let i = 0; i < x.length; i++) x[i] = r() * 0.05;
    for (let k = 0; k < 8; k++) { const o = Math.round(SR * (0.3 + k * 0.45)); for (let i = 0; i < 2400; i++) x[o + i]! += r() * 0.6 * Math.exp(-i / 300); }
    for (const target of CHORDS) expect(hitsOf(runDetector(x, () => target)), target).toHaveLength(0);
  }, 60_000);
});
