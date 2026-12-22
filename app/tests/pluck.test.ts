// Audibilidad de los acordes de «Ritmos» en el altavoz de un móvil (filtro paso alto de 800 Hz, 24 dB/oct).
// La onda triangular original quedaba por debajo de la percusión; la cuerda pulsada debe quedar claramente por encima
// sin subir el volumen total ni el pico de la mezcla.
import { describe, expect, it } from 'vitest';
import { karplusStrong, PLUCK_GAIN } from '../src/audio/synth';
import { rhythmDemo } from '../src/features/learn/rhythms';
import { RHYTHM_LIBRARY } from '../src/features/learn/rhythmData';
const SR = 44100;
function biquad(type: 'hp' | 'bp', f0: number, Q: number) {
  const w = 2 * Math.PI * f0 / SR, cw = Math.cos(w), al = Math.sin(w) / (2 * Q);
  let b0, b1, b2; if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
  return (x: Float32Array) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let n = 0; n < x.length; n++) { const v = (b0 * x[n]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[n]!; y2 = y1; y1 = v; y[n] = v; } return y; };
}
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
describe('cuerda pulsada', () => {
  it('karplusStrong suena en la frecuencia pedida y está normalizada', () => {
    for (const f of [82.41, 110, 196, 329.63]) {
      const x = karplusStrong(f, SR, 0.5);
      expect(peak(x)).toBeCloseTo(1, 5);
      // Autocorrelación: el mejor periodo está a ±1 muestra de SR/f.
      let best = 0, bestLag = 0;
      for (let lag = 40; lag < 800; lag++) { let s = 0; for (let n = 2000; n < 12000; n++) s += x[n]! * x[n + lag]!; if (s > best) { best = s; bestLag = lag; } }
      expect(Math.abs(bestLag - SR / f)).toBeLessThanOrEqual(1.5);
    }
  });

  it('en los 61 ritmos con acordes, los acordes se oyen en un móvil sin subir el volumen', () => {
    const phone = (x: Float32Array) => biquad('hp', 800, 0.707)(biquad('hp', 800, 0.707)(x));
    let n = 0;
    for (const r of RHYTHM_LIBRARY) {
      const d = rhythmDemo(r, 2); const len = Math.ceil((d.end / 1000 + 1.5) * SR);
      const tri = new Float32Array(len), ks = new Float32Array(len), dr = new Float32Array(len);
      let strings = 0;
      for (const e of d.events) {
        const s0 = Math.floor(e.delay * SR);
        if (e.kind === 'string') {
          strings++;
          const nT = Math.floor((e.duration + 0.04) * SR);
          for (let i = 0; i < nT && s0 + i < len; i++) { const t = i / SR; const env = t < 0.012 ? 0.0001 + (e.velocity - 0.0001) * t / 0.012 : e.velocity * Math.pow(0.0001 / e.velocity, Math.min(1, (t - 0.012) / (e.duration - 0.012))); const ph = (t * e.freq) % 1; const w = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4; tri[s0 + i]! += 0.85 * env * w; }
          const k = karplusStrong(e.freq, SR, 1.6); const g = e.velocity * PLUCK_GAIN; const nK = Math.floor((e.duration + 0.3) * SR);
          for (let i = 0; i < nK && i < k.length && s0 + i < len; i++) { const t = i / SR; const env = t < e.duration * 0.6 ? 1 : Math.pow(0.0001 / g, Math.min(1, (t - e.duration * 0.6) / (e.duration * 0.4 + 0.25))); ks[s0 + i]! += 0.85 * g * env * k[i]!; }
        } else {
          const dur = e.drum === 'hihat' ? 0.045 : e.drum === 'chuck' ? 0.06 : 0.14; const nD = Math.floor((dur + 0.02) * SR);
          const noise = new Float32Array(nD).map(() => Math.random() * 2 - 1);
          const f = e.drum === 'hihat' ? biquad('hp', 7000, 0.707)(noise) : biquad('bp', e.drum === 'chuck' ? 1800 : 2200, e.drum === 'chuck' ? 0.8 : 0.7)(noise);
          for (let i = 0; i < nD && s0 + i < len; i++) { const t = i / SR; dr[s0 + i]! += 0.85 * e.velocity * Math.pow(0.0001 / e.velocity, Math.min(1, t / dur)) * f[i]!; }
        }
      }
      if (!strings) continue;
      n++;
      const db = (a: number, b: number) => 20 * Math.log10(a / b);
      const drumsPhone = rms(phone(dr));
      expect(db(rms(phone(ks)), drumsPhone), r.id).toBeGreaterThan(12);
      expect(db(rms(phone(ks)), drumsPhone) - db(rms(phone(tri)), drumsPhone), r.id).toBeGreaterThan(10);
      expect(rms(ks) / rms(tri), r.id).toBeLessThan(1.25);           // volumen total parecido al de antes
      expect(peak(ks.map((v, i) => v + dr[i]!)), r.id).toBeLessThan(0.9); // sin saturar
    }
    expect(n).toBe(61);
  }, 90_000);
});
