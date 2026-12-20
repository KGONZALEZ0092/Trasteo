// Afinador: el detector de tono y las afinaciones dan lo mismo que la app actual, y el seguimiento en tiempo
// real (mediana, cuerda bloqueada, margen del verde, silencio) se comporta como startTunerPitchLoop.
import { describe, expect, it } from 'vitest';
import {
  detectPitchMPM, GUITAR_TUNINGS, nearestString, parseRef, parseTuning, presetStrings, searchRange, TunerTracker, tunerStatus, windowLength,
} from '../src/features/tuner/pitch';
import { loadLegacy, plain } from './legacy';

const SR = 48000;
/** Nota «de guitarra»: fundamental con armónicos que se apagan, y algo de ruido determinista. */
function pluck(freq: number, len = 4096, noise = 0.02, seed = 1): Float32Array {
  const out = new Float32Array(len);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    out[i] = 0.5 * Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * 2 * freq * t + 0.3)
      + 0.15 * Math.sin(2 * Math.PI * 3 * freq * t + 1.1) + noise * rnd();
  }
  return out;
}
const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

describe('detectPitchMPM igual que la app actual', () => {
  const L = loadLegacy();
  const freqs = [41.2, 55, 73.42, 82.41, 98, 110, 146.83, 196, 246.94, 261.63, 329.63, 392, 440, 523.25, 659.25, 880, 1046.5];
  for (const f of freqs) {
    for (const detune of [-30, -7, 0, 3, 25]) {
      const freq = f * Math.pow(2, detune / 1200);
      it(`${freq.toFixed(2)} Hz`, () => {
        const strings = null;
        const { minF, maxF } = searchRange(strings);
        const full = pluck(freq, 4096, 0.03, Math.round(freq * 10));
        const win = full.subarray(full.length - windowLength(SR, minF, full.length));
        const mine = detectPitchMPM(win, SR, minF, maxF);
        const theirs = plain(L.detectPitchMPM(win as never, SR as never, minF as never, maxF as never)) as typeof mine;
        expect(mine).toEqual(theirs);
        if (freq >= minF * 1.05 && freq <= maxF / 1.05) { expect(mine).not.toBeNull(); expect(Math.abs(cents(mine!.freq, freq))).toBeLessThan(1.5); }
      });
    }
  }
  // Señales con el 2º armónico fuerte: ahí el umbral del 90 % decide entre la nota y su octava.
  it('armónicos fuertes: misma nota (u octava) que la app actual', () => {
    let compared = 0;
    for (const f of [82.41, 110, 146.83, 196, 246.94, 329.63]) {
      for (const h2 of [0.2, 0.5, 0.8, 1.2, 1.6, 2, 2.5, 3, 3.4, 3.6, 3.8, 4, 4.5, 5]) {
        const buf = new Float32Array(4096);
        for (let i = 0; i < buf.length; i++) { const t = i / SR; buf[i] = 0.3 * Math.sin(2 * Math.PI * f * t) + 0.3 * h2 * Math.sin(2 * Math.PI * 2 * f * t + 0.7) + 0.1 * Math.sin(2 * Math.PI * 3 * f * t); }
        const mine = detectPitchMPM(buf, SR, 60, 1400);
        expect(mine).toEqual(plain(L.detectPitchMPM(buf as never, SR as never, 60 as never, 1400 as never)));
        compared++;
      }
    }
    expect(compared).toBe(84);
  });
  it('silencio y ruido no dan nota', () => {
    const silent = new Float32Array(4096);
    expect(detectPitchMPM(silent, SR, 60, 1050)).toBeNull();
    expect(L.detectPitchMPM(silent as never, SR as never, 60 as never, 1050 as never)).toBeNull();
    const noise = pluck(0, 4096, 0.6, 7).map((v) => v); // solo ruido
    expect(detectPitchMPM(noise, SR, 60, 1050)).toEqual(plain(L.detectPitchMPM(noise as never, SR as never, 60 as never, 1050 as never)));
  });
});

describe('afinaciones', () => {
  it('mismas afinaciones que la app actual', () => {
    expect(GUITAR_TUNINGS).toEqual(plain(loadLegacy().GUITAR_TUNINGS));
  });
  it('cuerdas de guitarra, ukelele y referencia', () => {
    const g = presetStrings('guitar', 'standard', 440);
    expect(g.map((s) => s.l)).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
    expect(g[1]!.f).toBeCloseTo(110, 6);
    expect(presetStrings('ukulele', 'dropD', 440).map((s) => s.l)).toEqual(['G4', 'C4', 'E4', 'A4']);
    expect(presetStrings('guitar', 'dropD', 442)[0]!.l).toBe('D2');
    expect(presetStrings('guitar', 'dropD', 442)[5]!.f).toBeCloseTo(442 * Math.pow(2, -5 / 12), 6);
  });
  it('valores guardados inválidos vuelven a los de serie', () => {
    expect(parseTuning('openG')).toBe('openG');
    expect(parseTuning('xx')).toBe('standard');
    expect(parseTuning(null)).toBe('standard');
    expect(parseRef('432')).toBe(432);
    expect(parseRef('414')).toBe(440);
    expect(parseRef('467')).toBe(440);
    expect(parseRef(null)).toBe(440);
  });
  it('cuerda más cercana', () => {
    const g = presetStrings('guitar', 'standard', 440);
    expect(nearestString(108, 'guitar', g)?.l).toBe('A2');
    expect(nearestString(108, 'chromatic', g)).toBeNull();
    expect(nearestString(2000, 'guitar', g)).toBeNull();
  });
});

describe('seguimiento en tiempo real', () => {
  const g = presetStrings('guitar', 'standard', 440);
  const read = (freq: number) => ({ freq, clarity: 0.95, rms: 0.1 });
  it('dice qué cuerda y si subir o bajar, con margen para el verde', () => {
    const tr = new TunerTracker();
    let f = tr.step(read(110 * Math.pow(2, -20 / 1200)), 1000, 'guitar', g, 440)!;
    expect(f.string).toEqual({ label: 'A2', idx: 1, count: 6 });
    expect(f.text).toBe(true);
    expect(tunerStatus(f)).toBe('5ª cuerda · sube (aprieta) -20¢');
    expect(f.inTune).toBe(false);
    // Entra en verde a ±4¢ …
    for (let i = 0; i < 6; i++) f = tr.step(read(110 * Math.pow(2, 3 / 1200)), 1100 + i * 100, 'guitar', g, 440)!;
    expect(f.inTune).toBe(true);
    // … y no sale hasta pasar ±7¢
    for (let i = 0; i < 6; i++) f = tr.step(read(110 * Math.pow(2, 6 / 1200)), 1800 + i * 100, 'guitar', g, 440)!;
    expect(f.inTune).toBe(true);
    for (let i = 0; i < 6; i++) f = tr.step(read(110 * Math.pow(2, 9 / 1200)), 2500 + i * 100, 'guitar', g, 440)!;
    expect(f.inTune).toBe(false);
    expect(tunerStatus(f)).toBe('5ª cuerda · baja (afloja) +9¢');
  });
  it('mantiene la cuerda hasta 4 lecturas seguidas de otra', () => {
    const tr = new TunerTracker();
    tr.step(read(110), 0, 'guitar', g, 440);
    let f = tr.step(read(146.83), 100, 'guitar', g, 440)!;
    // La mediana descarta el primer salto
    expect(f.string?.label).toBe('A2');
    for (let i = 2; i <= 5; i++) f = tr.step(read(146.83), i * 100, 'guitar', g, 440)!;
    expect(f.string?.label).toBe('D3');
  });
  it('cromático: nota y octava más cercanas', () => {
    const tr = new TunerTracker();
    const f = tr.step(read(440 * Math.pow(2, 12 / 1200)), 0, 'chromatic', g, 440)!;
    expect(f.note + f.octave).toBe('A4');
    expect(f.string).toBeNull();
    expect(tunerStatus(f)).toBe('baja +12¢');
  });
  it('tras el silencio se atenúa y a los 2,5 s se borra', () => {
    const tr = new TunerTracker();
    tr.step(read(110), 0, 'guitar', g, 440);
    expect(tr.step(null, 500, 'guitar', g, 440)!.active).toBe(true);
    const dim = tr.step(null, 1500, 'guitar', g, 440)!;
    expect(dim.active).toBe(false);
    expect(dim.cleared).toBe(false);
    expect(tr.step(null, 2600, 'guitar', g, 440)!.cleared).toBe(true);
    expect(tr.step(null, 2700, 'guitar', g, 440)).toBeNull();
  });
  it('muy desafinada: «sube bastante»', () => {
    const tr = new TunerTracker();
    const f = tr.step(read(110 * Math.pow(2, -120 / 1200)), 0, 'guitar', g, 440)!;
    expect(tunerStatus(f)).toBe('5ª cuerda · muy baja: sube bastante');
  });
});
