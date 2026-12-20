// El ejercicio con micrófono de las lecciones decide igual que la app actual (autocorrelación y cromagrama).
import { describe, expect, it } from 'vitest';
import { loadLegacy, plain } from './legacy';
import { chordTemplateScore, detectPitchAutocorrelation, lessonMicStep, micChroma } from '../src/features/learn/micDetect';
import { LESSONS } from '../src/features/learn/learn';

const L = loadLegacy();
const SR = 48000, FFT = 8192;
const midiF = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function tone(freqs: number[], n: number, amp = 0.2): Float32Array {
  const b = new Float32Array(n);
  freqs.forEach((f) => { for (let h = 1; h <= 4; h++) for (let i = 0; i < n; i++) b[i]! += (amp / h) * Math.sin(2 * Math.PI * f * h * i / SR); });
  return b;
}
// Espectro en dB a partir de una señal (DFT de los bins que hacen falta, con ventana de Blackman como el analizador)
function spectrumDb(sig: Float32Array): Float32Array {
  const N = FFT, out = new Float32Array(N / 2).fill(-200);
  const w = (i: number) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N);
  const hi = Math.ceil(2100 / (SR / N));
  for (let k = 1; k <= hi; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < N; i++) { const v = sig[i]! * w(i); const a = 2 * Math.PI * k * i / N; re += v * Math.cos(a); im -= v * Math.sin(a); }
    out[k] = 20 * Math.log10(Math.sqrt(re * re + im * im) / N + 1e-12);
  }
  return out;
}

describe('Aprende · micrófono de las lecciones', () => {
  it('detectPitchAutocorrelation da la misma frecuencia que la app actual', () => {
    for (const m of [40, 45, 50, 55, 57, 59, 62, 64, 67, 69, 72, 76]) {
      for (const amp of [0.005, 0.05, 0.3]) {
        const b = tone([midiF(m)], 4096, amp);
        const legacy = plain(L.run(`detectPitchAutocorrelation(new Float32Array(${JSON.stringify(Array.from(b))}), ${SR})`));
        expect(detectPitchAutocorrelation(b, SR)).toEqual(legacy);
      }
    }
    expect(detectPitchAutocorrelation(new Float32Array(4096), SR)).toBeNull();
  });
  const CASES: [string, number[]][] = [['C', [48, 52, 55, 60, 64]], ['G', [43, 47, 50, 55, 59, 67]], ['Am', [45, 52, 57, 60, 64]], ['E', [40, 47, 52, 56, 59, 64]], ['D', [50, 57, 62, 66]], ['Em', [40, 47, 52, 55, 59, 64]]];
  const spectra = CASES.map(([c, ms]) => [c, spectrumDb(tone(ms.map(midiF), FFT, 0.08))] as const);
  it('cromagrama y parecido con cada acorde iguales a ghMicChroma / ghChordTemplateScore', () => {
    for (const [, db] of spectra) {
      const legacy = plain(L.run(`ghMicChromaAnalyser = { fftSize: ${FFT}, getFloatFrequencyData(b) { b.set(new Float32Array(${JSON.stringify(Array.from(db))})); } };
        ghMicFreqBuf = new Float32Array(${FFT / 2}); const r = ghMicChroma(${SR}); r && { chroma: Array.from(r.chroma), clarity: r.clarity, peakCount: r.peakCount,
        scores: ['C','G','D','A','E','Am','Em','Dm','F','Cm','A7','Bm'].map(c => ghChordTemplateScore(r.chroma, c)) }`)) as { chroma: number[]; clarity: number; peakCount: number; scores: number[] };
      const r = micChroma(db, SR, FFT)!;
      expect({ chroma: Array.from(r.chroma), clarity: r.clarity, peakCount: r.peakCount }).toEqual({ chroma: legacy.chroma, clarity: legacy.clarity, peakCount: legacy.peakCount });
      expect(['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'Cm', 'A7', 'Bm'].map((c) => chordTemplateScore(r.chroma, c))).toEqual(legacy.scores);
    }
  });
  it('el ejercicio reconoce el acorde pedido y no otro; la nota necesita 5 lecturas seguidas', () => {
    const chordLessons = LESSONS.filter((l) => l.mic.type === 'chord');
    expect(chordLessons.length).toBeGreaterThan(0);
    for (const [c, db] of spectra) {
      const time = tone([110], 4096, 0.1);
      let s = { hits: 0, success: false, heard: null as string | null };
      for (let k = 0; k < 3; k++) s = lessonMicStep('chord', c, s.hits, time, db, SR, FFT);
      expect(s.heard).toBe(c);
      expect(s.success).toBe(true);
      const other = c === 'C' ? 'G' : 'C';
      expect(lessonMicStep('chord', other, 2, time, db, SR, FFT).hits).toBe(0);
    }
    const a = tone([midiF(57)], 4096, 0.2);
    let n = { hits: 0, success: false, heard: null as string | null };
    for (let k = 0; k < 4; k++) n = lessonMicStep('note', 'A', n.hits, a, null, SR, FFT);
    expect([n.heard, n.success]).toEqual(['A', false]);
    n = lessonMicStep('note', 'A', n.hits, a, null, SR, FFT);
    expect(n.success).toBe(true);
    expect(lessonMicStep('note', 'C', 4, a, null, SR, FFT).hits).toBe(0);
    expect(lessonMicStep('note', 'C', 3, new Float32Array(4096), null, SR, FFT)).toEqual({ heard: null, hits: 2, success: false });
  });
});
