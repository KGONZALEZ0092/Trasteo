// Sensibilidad del micrófono: una guitarra captada muy baja (como en muchos móviles sin control automático de
// volumen) no llega a los umbrales de detección; con la ganancia por defecto de la v3 (×3) sí.
import { describe, expect, it } from 'vitest';
import { DEFAULT_MIC_GAIN, MIC_GAINS } from '../src/audio/micInput';
import { detectPitchMPM } from '../src/features/tuner/pitch';
import { detectPitchAutocorrelation } from '../src/features/learn/micDetect';

const SR = 48000;
function string(freq: number, rms: number, n = 4096): Float32Array {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; b[i] = Math.sin(2 * Math.PI * freq * t) + 0.5 * Math.sin(4 * Math.PI * freq * t + 0.3) + 0.25 * Math.sin(6 * Math.PI * freq * t + 1.1); }
  let r = 0; for (const v of b) r += v * v; r = Math.sqrt(r / n);
  for (let i = 0; i < n; i++) b[i] = b[i]! * rms / r;
  return b;
}
const amp = (b: Float32Array, g: number) => b.map((v) => v * g);

describe('sensibilidad del micrófono', () => {
  it('por defecto ×3, con «Normal» (×1) como antes', () => {
    expect(DEFAULT_MIC_GAIN).toBe(3);
    expect(MIC_GAINS.map((g) => g.value)).toEqual([1, 3, 6, 12]);
  });
  it('afinador: una cuerda La muy baja no se detecta sin ganancia y sí con ×3, en el mismo tono', () => {
    const quiet = string(110, 0.003);
    expect(detectPitchMPM(quiet, SR, 60, 1400)).toBeNull();
    const r = detectPitchMPM(amp(quiet, DEFAULT_MIC_GAIN), SR, 60, 1400);
    expect(r).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(r!.freq / 110))).toBeLessThan(5);
  });
  it('lecciones y Mi tono: una nota muy baja no se detecta sin ganancia y sí con ×3 (mismo umbral que el afinador)', () => {
    const quiet = string(196, 0.004);
    expect(detectPitchAutocorrelation(quiet, SR)).toBeNull();
    const f = detectPitchAutocorrelation(amp(quiet, DEFAULT_MIC_GAIN), SR);
    expect(f).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(f! / 196))).toBeLessThan(20);
  });
  it('el silencio con ruido de fondo sigue sin dar notas con ×3', () => {
    const noise = new Float32Array(4096).map(() => (Math.random() * 2 - 1) * 0.0008);
    expect(detectPitchMPM(amp(noise, DEFAULT_MIC_GAIN), SR, 60, 1400)).toBeNull();
    expect(detectPitchAutocorrelation(amp(noise, DEFAULT_MIC_GAIN), SR)).toBeNull();
  });
});
