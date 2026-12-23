// Afinador: detección de tono, afinaciones y seguimiento en tiempo real.
// Traslado fiel de index.html: detectPitchMPM, GUITAR_TUNINGS, getTunerPresetStrings, tunerNearestString
// y la lógica de startTunerPitchLoop (mediana, cuerda «bloqueada», margen del verde y silencio),
// separada del DOM para poder probarla.
import { MIC_MIN_RMS } from '../../audio/micInput';
import { SHARP_NOTES } from '../../music/notes';

export type TunerMode = 'guitar' | 'ukulele' | 'chromatic';

export const GUITAR_TUNINGS: Record<string, { name: string; midi: number[] }> = {
  standard: { name: 'Estándar (Mi La Re Sol Si Mi)', midi: [40, 45, 50, 55, 59, 64] },
  dropD: { name: 'Drop D (Re La Re Sol Si Mi)', midi: [38, 45, 50, 55, 59, 64] },
  halfDown: { name: 'Medio tono abajo (Mib)', midi: [39, 44, 49, 54, 58, 63] },
  fullDown: { name: 'Un tono abajo (Re)', midi: [38, 43, 48, 53, 57, 62] },
  doubleDropD: { name: 'Doble Drop D (Re La Re Sol Si Re)', midi: [38, 45, 50, 55, 59, 62] },
  dropC: { name: 'Drop C (Do Sol Do Fa La Re)', midi: [36, 43, 48, 53, 57, 62] },
  dadgad: { name: 'DADGAD (Re La Re Sol La Re)', midi: [38, 45, 50, 55, 57, 62] },
  openG: { name: 'Open G (Re Sol Re Sol Si Re)', midi: [38, 43, 50, 55, 59, 62] },
  openD: { name: 'Open D (Re La Re Fa# La Re)', midi: [38, 45, 50, 54, 57, 62] },
  openE: { name: 'Open E (Mi Si Mi Sol# Si Mi)', midi: [40, 47, 52, 56, 59, 64] },
  openC: { name: 'Open C (Do Sol Do Sol Do Mi)', midi: [36, 43, 48, 55, 60, 64] },
};

export const REF_MIN = 415;
export const REF_MAX = 466;

/** Valores guardados por la app actual (trasteo_tuning_v1 y trasteo_tuner_ref_v1), validados igual. */
export function parseTuning(v: string | null): string { return v && GUITAR_TUNINGS[v] ? v : 'standard'; }
export function parseRef(v: string | null): number { const n = Number(v); return n >= REF_MIN && n <= REF_MAX ? n : 440; }

export interface TunerString { /** Nota con octava en sostenidos, p. ej. «E2». */ l: string; /** Nota sin octava. */ n: string; f: number }

export const midiFreq = (m: number, refA: number): number => refA * Math.pow(2, (m - 69) / 12);

export function presetStrings(mode: TunerMode, tuning: string, refA: number): TunerString[] {
  const mk = (m: number): TunerString => { const n = SHARP_NOTES[m % 12]!; return { l: `${n}${Math.floor(m / 12) - 1}`, n, f: midiFreq(m, refA) }; };
  if (mode === 'ukulele') return [67, 60, 64, 69].map(mk);
  return (GUITAR_TUNINGS[tuning] ?? GUITAR_TUNINGS.standard!).midi.map(mk);
}

export interface NearestString extends TunerString { idx: number; cents: number; count: number }

/** Cuerda más cercana a lo que suena (a menos de 350 cents), para decir «sube» o «baja». */
export function nearestString(freq: number, mode: TunerMode, list: TunerString[]): NearestString | null {
  if (mode === 'chromatic') return null;
  let best: NearestString | null = null;
  list.forEach((s, i) => {
    const c = 1200 * Math.log2(freq / s.f);
    if (!best || Math.abs(c) < Math.abs(best.cents)) best = { ...s, idx: i, cents: c, count: list.length };
  });
  const b = best as NearestString | null;
  return b && Math.abs(b.cents) <= 350 ? b : null;
}

export interface PitchReading { freq: number; clarity: number; rms: number }

let nsdfBuf: Float32Array | null = null;

/** Detector de tono McLeod (NSDF) con interpolación parabólica: precisión por debajo de 1 cent. */
export function detectPitchMPM(buf: Float32Array, sr: number, minF: number, maxF: number): PitchReading | null {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i]! * buf[i]!;
  rms = Math.sqrt(rms / n);
  if (rms < MIC_MIN_RMS) return null;
  const maxLag = Math.min(Math.floor(sr / minF) + 2, Math.floor(n / 2));
  const minLag = Math.max(2, Math.floor(sr / maxF));
  const W = n - maxLag;
  if (!nsdfBuf || nsdfBuf.length < maxLag + 2) nsdfBuf = new Float32Array(maxLag + 2);
  const nsdf = nsdfBuf;
  for (let tau = 0; tau <= maxLag; tau++) {
    let acf = 0, m = 0;
    for (let i = 0; i < W; i++) { const a = buf[i]!, b = buf[i + tau]!; acf += a * b; m += a * a + b * b; }
    nsdf[tau] = m > 0 ? (2 * acf) / m : 0;
  }
  // Picos de cada lóbulo positivo, tras el primer cruce por cero
  let tau = 1;
  while (tau < maxLag && nsdf[tau]! > 0) tau++;
  const peaks: number[] = [];
  let best = -1, bestVal = 0;
  for (; tau < maxLag; tau++) {
    if (nsdf[tau]! > 0 && nsdf[tau - 1]! <= 0) { best = -1; bestVal = 0; }
    if (nsdf[tau]! > 0) {
      if (nsdf[tau]! > bestVal) { bestVal = nsdf[tau]!; best = tau; }
      if (nsdf[tau + 1]! <= 0 && best > 0) { peaks.push(best); best = -1; bestVal = 0; }
    }
  }
  if (best > 0) peaks.push(best);
  if (!peaks.length) return null;
  let maxVal = 0;
  peaks.forEach((p) => { if (nsdf[p]! > maxVal) maxVal = nsdf[p]!; });
  if (maxVal < 0.6) return null;
  const pick = peaks.find((p) => nsdf[p]! >= 0.9 * maxVal && p >= minLag);
  if (!pick) return null;
  const s0 = nsdf[pick - 1]!, s1 = nsdf[pick]!, s2 = nsdf[pick + 1]!;
  const den = s0 - 2 * s1 + s2;
  const shift = den !== 0 ? 0.5 * (s0 - s2) / den : 0;
  const f = sr / (pick + Math.max(-1, Math.min(1, shift)));
  return f >= minF && f <= maxF ? { freq: f, clarity: s1, rms } : null;
}

/** Rango de búsqueda y longitud de ventana, como startTunerPitchLoop. */
export function searchRange(strings: TunerString[] | null): { minF: number; maxF: number } {
  const lowest = strings ? Math.min(...strings.map((s) => s.f)) : 60;
  const highest = strings ? Math.max(...strings.map((s) => s.f)) : 1050;
  return { minF: Math.max(38, lowest * 0.75), maxF: Math.min(1400, highest * 1.6) };
}
export const windowLength = (sr: number, minF: number, bufLen: number): number => ((sr / minF) * 2.6 < 2048 ? 2048 : bufLen);

/** Lo que el afinador muestra en cada fotograma. */
export interface TunerFrame {
  /** Hay lectura reciente (la aguja va encendida). */
  active: boolean;
  /** Toca actualizar textos (cada 90 ms, o al apagarse). */
  text: boolean;
  /** Se acabó la lectura tras 2,5 s de silencio: volver a «Escuchando…». */
  cleared: boolean;
  needle: number;
  inTune: boolean;
  freq: number;
  /** Nota con octava en sostenidos (sin formatear a la notación). */
  note: string;
  octave: string;
  /** Datos de la cuerda para el texto de estado; null en cromático. */
  string: { label: string; idx: number; count: number } | null;
  cents: number;
}

/** Estado del afinador en tiempo real (tunerRT de la app actual). */
export class TunerTracker {
  private hist: number[] = [];
  private disp: number | null = null;
  private target: number | null = null;
  private inTune = false;
  private lastHit = 0;
  private lastText = 0;
  private lock: string | null = null;
  private lockCount = 0;
  private cand: string | null = null;
  private cur: { freq: number; note: string; octave: string; string: TunerFrame['string']; cents: number } | null = null;

  reset(): void {
    this.hist = []; this.disp = null; this.target = null; this.inTune = false; this.lastHit = 0;
    this.lock = null; this.lockCount = 0; this.cand = null; this.cur = null;
  }

  /** Un fotograma: `det` es la lectura del detector (o null si no hay tono claro). Devuelve null si no hay nada que dibujar. */
  step(det: PitchReading | null, now: number, mode: TunerMode, strings: TunerString[], refA: number): TunerFrame | null {
    if (det) {
      const freqRaw = det.freq;
      // Mediana de las últimas lecturas: quita saltos sueltos sin añadir retraso apreciable
      this.hist.push(freqRaw);
      if (this.hist.length > 5) this.hist.shift();
      const sorted = [...this.hist].sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)]!;
      const jump = Math.abs(1200 * Math.log2(freqRaw / med)) > 60;
      const freq = jump ? med : freqRaw;
      this.lastHit = now;

      let cents: number, note: string, octave: string, string: TunerFrame['string'] = null;
      const target = nearestString(freq, mode, strings);
      if (target) {
        // Mantiene la cuerda elegida salvo que otra se confirme varias lecturas seguidas
        if (this.lock && this.lock !== target.l) {
          if (this.cand === target.l) this.lockCount++;
          else { this.cand = target.l; this.lockCount = 1; }
          if (this.lockCount >= 4) { this.lock = target.l; this.lockCount = 0; this.disp = null; }
        } else { this.lock = target.l; this.lockCount = 0; }
        const locked = strings.find((s) => s.l === this.lock) ?? target;
        cents = 1200 * Math.log2(freq / locked.f);
        note = locked.n;
        octave = locked.l.replace(/^[A-G]#?/, '');
        string = { label: locked.l, idx: strings.indexOf(locked), count: strings.length };
      } else {
        const midiFloat = 69 + 12 * Math.log2(freq / refA);
        const nearestMidi = Math.round(midiFloat);
        cents = (midiFloat - nearestMidi) * 100;
        note = SHARP_NOTES[((nearestMidi % 12) + 12) % 12]!;
        octave = String(Math.floor(nearestMidi / 12) - 1);
        const label = note + octave;
        if (this.lock !== label) { this.lock = label; this.disp = null; }
      }
      this.target = Math.max(-60, Math.min(60, cents));
      // Margen para el verde: entra a ±4¢ y sale pasados ±7¢ (no parpadea en el borde)
      const a = Math.abs(cents);
      this.inTune = this.inTune ? a <= 7 : a <= 4;
      this.cur = { freq, note, octave, string, cents };
    }
    // Si la cuerda deja de sonar, la última lectura se mantiene un momento y luego se atenúa
    if (this.target === null || !this.cur) return null;
    const silentFor = now - this.lastHit;
    if (this.disp === null) this.disp = this.target;
    this.disp += (this.target - this.disp) * 0.35; // suavizado: la aguja se desliza, no salta
    const active = silentFor < 1200;
    const frame: TunerFrame = { active, text: false, cleared: false, needle: this.disp, inTune: this.inTune && active, ...this.cur };
    if (now - this.lastText > 90 || !active) {
      this.lastText = now;
      if (active) frame.text = true;
      else if (silentFor > 2500) {
        this.target = null; this.disp = null; this.inTune = false; this.hist = [];
        frame.cleared = true;
      }
    }
    return frame;
  }
}

/** Texto de estado (en español; la interfaz lo traduce con tx). Igual que la app actual. */
export function tunerStatus(f: Pick<TunerFrame, 'cents' | 'string'>): string {
  const c = Math.round(f.cents);
  if (f.string) {
    const { idx, count } = f.string;
    const ordinal = count === 6 ? `${6 - idx}ª cuerda` : `Cuerda ${idx + 1}`;
    if (Math.abs(f.cents) > 50) return c < 0 ? `${ordinal} · muy baja: sube bastante` : `${ordinal} · muy alta: baja bastante`;
    return Math.abs(f.cents) <= 5 ? `${ordinal} · afinada` : c < 0 ? `${ordinal} · sube (aprieta) ${c}¢` : `${ordinal} · baja (afloja) +${c}¢`;
  }
  return Math.abs(f.cents) <= 5 ? 'afinada' : c < 0 ? `sube ${c}¢` : `baja +${c}¢`;
}
