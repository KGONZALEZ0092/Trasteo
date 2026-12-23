// Entrada del micrófono con sensibilidad ajustable. Muchos móviles captan la guitarra muy baja con el control
// automático de volumen desactivado (que hace falta para medir bien la afinación), y los umbrales de detección se
// quedaban sin alcanzar. Todas las funciones que usan el micrófono pasan por aquí: micrófono → ganancia → análisis.
// El ajuste está en Ajustes («Sensibilidad del micrófono») y es solo de la v3.
/** Volumen mínimo (RMS) para considerar que hay sonido: el mismo del afinador en todos los usos del micrófono. */
export const MIC_MIN_RMS = 0.005;
export const MIC_GAIN_KEY = 'trasteo_v3_mic_gain';
export const MIC_GAINS = [
  { value: 1, label: 'Normal' },
  { value: 3, label: 'Alta' },
  { value: 6, label: 'Muy alta' },
  { value: 12, label: 'Máxima' },
] as const;
export const DEFAULT_MIC_GAIN = 3;

export function readMicGain(): number {
  try {
    const v = Number(localStorage.getItem(MIC_GAIN_KEY));
    return MIC_GAINS.some((g) => g.value === v) ? v : DEFAULT_MIC_GAIN;
  } catch { return DEFAULT_MIC_GAIN; }
}

export function writeMicGain(v: number): void {
  try { localStorage.setItem(MIC_GAIN_KEY, String(v)); } catch { /* sin almacenamiento */ }
}

// Micrófono activo, para el medidor de nivel (MicLevelMeter) que muestran todas las pantallas que lo usan.
export interface ActiveMic { analyser: AnalyserNode; stream: MediaStream }
let active: ActiveMic | null = null;
const listeners = new Set<() => void>();
export const activeMic = (): ActiveMic | null => active;
export function subscribeMic(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** ¿Sigue abierto ese micrófono? (al pararlo, las pistas pasan a «ended»). */
export const micLive = (m: ActiveMic | null): boolean => !!m && m.stream.getAudioTracks().some((t) => t.readyState === 'live' && t.enabled);

/** Fuente del micrófono ya amplificada: conecta a ella el analizador. */
export function micSource(ctx: AudioContext, stream: MediaStream, gain = readMicGain()): AudioNode {
  const src = ctx.createMediaStreamSource(stream);
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  // Analizador propio del medidor (no se mezcla con los de la detección).
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0;
  g.connect(analyser);
  active = { analyser, stream };
  listeners.forEach((f) => f());
  return g;
}

/** Nivel de entrada de 0 a 1 a partir del pico de la señal ya amplificada (escala de −60 dB a 0 dB). */
export function levelFromSamples(buf: Float32Array): { level: number; clip: boolean } {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]!); if (a > peak) peak = a; }
  const db = 20 * Math.log10(Math.max(peak, 1e-6));
  return { level: Math.max(0, Math.min(1, (db + 60) / 60)), clip: peak >= 0.98 };
}
