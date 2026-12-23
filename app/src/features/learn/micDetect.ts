// Micrófono de las lecciones: traslado fiel de index.html (detectPitchAutocorrelation, ghMicChroma,
// ghChordTemplateScore y la decisión de lessonToggleMic). Sin pantalla, para poder probarlo con señales sintéticas.
import { MIC_MIN_RMS } from '../../audio/micInput';
import { getChordNotes } from '../../music/chords';
import { normalizeRoot, SHARP_NOTES } from '../../music/notes';

/** detectPitchAutocorrelation: frecuencia fundamental por autocorrelación (65–980 Hz) o null. */
export function detectPitchAutocorrelation(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i]! * buf[i]!;
  rms = Math.sqrt(rms / buf.length);
  if (rms < MIC_MIN_RMS) return null;
  const minFreq = 65, maxFreq = 980;
  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.min(buf.length - 1, Math.floor(sampleRate / minFreq));
  let bestLag = -1, bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < buf.length - lag; i++) sum += buf[i]! * buf[i + lag]!;
    if (sum > bestCorr) { bestCorr = sum; bestLag = lag; }
  }
  if (bestLag <= 0 || bestCorr <= 0.02) return null;
  return sampleRate / bestLag;
}

export interface ChromaResult { chroma: Float32Array; clarity: number; peakCount: number }

/** ghMicChroma: cromagrama de los picos del espectro (dB) entre 80 y 2000 Hz. */
export function micChroma(freq: Float32Array, sampleRate: number, fftSize: number): ChromaResult | null {
  const chroma = new Float32Array(12);
  const binHz = sampleRate / fftSize;
  let total = 0, peakCount = 0;
  const iLo = Math.max(2, Math.floor(80 / binHz)), iHi = Math.min(freq.length - 1, Math.ceil(2000 / binHz));
  let maxDb = -200;
  for (let i = iLo; i < iHi; i++) if (freq[i]! > maxDb) maxDb = freq[i]!;
  const floorDb = Math.max(-110, maxDb - 42);
  for (let i = iLo; i < iHi; i++) {
    const db = freq[i]!;
    if (db < floorDb) continue;
    if (!(db >= freq[i - 1]! && db >= freq[i + 1]!)) continue;
    const mag = Math.pow(10, db / 20);
    const f = i * binHz;
    const midi = 69 + 12 * Math.log2(f / 440);
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    const w = 1 / (1 + Math.abs(midi - Math.round(midi)) * 4) * (f < 300 ? 1.2 : 1);
    chroma[pc]! += mag * w;
    total += mag;
    peakCount++;
  }
  if (!total) return null;
  const max = Math.max(...chroma);
  for (let k = 0; k < 12; k++) chroma[k]! /= max;
  const sorted = Array.from(chroma).sort((x, y) => y - x);
  const clarity = (sorted[0]! + sorted[1]! + sorted[2]!) / (sorted.reduce((s2, v) => s2 + v, 0) || 1);
  return { chroma, clarity, peakCount };
}

/** ghChordTemplateScore: parecido (coseno) entre el cromagrama y la plantilla del acorde (raíz con más peso). */
export function chordTemplateScore(chroma: ArrayLike<number>, chord: string): number {
  const notes = getChordNotes(chord);
  const tpl = new Float32Array(12);
  notes.forEach((n, i) => { const pc = (SHARP_NOTES as readonly string[]).indexOf(normalizeRoot(n)); if (pc >= 0) tpl[pc] = i === 0 ? 1.25 : 1; });
  let dot = 0, na = 0, nb = 0;
  for (let k = 0; k < 12; k++) { dot += chroma[k]! * tpl[k]!; na += chroma[k]! * chroma[k]!; nb += tpl[k]! * tpl[k]!; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const DECOYS = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'Cm'];

export interface MicStep { heard: string | null; hits: number; success: boolean }

/** Una lectura del ejercicio de la lección (bucle de lessonToggleMic). `heard` es una nota (pc) o un acorde. */
export function lessonMicStep(type: 'note' | 'chord', target: string, hits: number, time: Float32Array,
  freq: Float32Array | null, sampleRate: number, fftSize: number): MicStep {
  if (type === 'note') {
    const f = detectPitchAutocorrelation(time, sampleRate);
    if (!f) return { heard: null, hits: Math.max(0, hits - 1), success: false };
    const pc = ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;
    const targetPc = (SHARP_NOTES as readonly string[]).indexOf(normalizeRoot(target));
    const h = pc === targetPc ? hits + 1 : 0;
    return { heard: SHARP_NOTES[pc]!, hits: h, success: h >= 5 };
  }
  let rms = 0; for (let k = 0; k < time.length; k++) rms += time[k]! * time[k]!;
  rms = Math.sqrt(rms / time.length);
  if (rms < MIC_MIN_RMS) return { heard: null, hits: 0, success: false };
  const res = freq ? micChroma(freq, sampleRate, fftSize) : null;
  if (!res || res.clarity < 0.42) return { heard: null, hits, success: false };
  const tScore = chordTemplateScore(res.chroma, target);
  const best = DECOYS.filter((c) => c !== target).map((c) => ({ c, s: chordTemplateScore(res.chroma, c) })).sort((x, y) => y.s - x.s)[0]!;
  const heard = tScore >= best.s ? target : best.c;
  const h = (tScore >= 0.78 && tScore >= best.s - 0.02) ? hits + 1 : 0;
  return { heard, hits: h, success: h >= 3 };
}
