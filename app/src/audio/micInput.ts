// Entrada del micrófono con sensibilidad ajustable. Muchos móviles captan la guitarra muy baja con el control
// automático de volumen desactivado (que hace falta para medir bien la afinación), y los umbrales de detección se
// quedaban sin alcanzar. Todas las funciones que usan el micrófono pasan por aquí: micrófono → ganancia → análisis.
// El ajuste está en Ajustes («Sensibilidad del micrófono») y es solo de la v3.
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

/** Fuente del micrófono ya amplificada: conecta a ella el analizador. */
export function micSource(ctx: AudioContext, stream: MediaStream, gain = readMicGain()): AudioNode {
  const src = ctx.createMediaStreamSource(stream);
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  return g;
}
