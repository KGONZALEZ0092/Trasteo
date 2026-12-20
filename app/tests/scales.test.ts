// Escalas, círculo de quintas, grados y «Oír acorde»: iguales que la app actual.
import { describe, expect, it } from 'vitest';
import {
  addToProg, ChordStabilizer, chordFromSpectrum, circleName, CIRCLE_OF_FIFTHS_MAJOR, CIRCLE_OF_FIFTHS_MINOR, CIRCLE_OF_FIFTHS_SIGNATURES,
  fifthsInfo, fifthsRootForMode, progPickerOptions, ROMAN, ROMAN_MINOR, romanToChord, SCALE_INTERVALS, scaleNotes,
} from '../src/music/scales';
import { SHARP_NOTES, FLAT_NOTES } from '../src/music/notes';
import { loadLegacy, plain } from './legacy';

const L = loadLegacy();

describe('constantes iguales que la app actual', () => {
  it('escalas, círculo, armaduras y grados', () => {
    expect(SCALE_INTERVALS).toEqual(plain(L.SCALE_INTERVALS));
    expect(CIRCLE_OF_FIFTHS_MAJOR).toEqual(plain(L.CIRCLE_OF_FIFTHS_MAJOR));
    expect(CIRCLE_OF_FIFTHS_MINOR).toEqual(plain(L.CIRCLE_OF_FIFTHS_MINOR));
    expect(CIRCLE_OF_FIFTHS_SIGNATURES).toEqual(plain(L.CIRCLE_OF_FIFTHS_SIGNATURES));
    expect(ROMAN).toEqual(plain(L.ROMAN));
    expect(ROMAN_MINOR).toEqual(plain(L.ROMAN_MINOR));
  });
  it('nombres del círculo', () => {
    for (const c of [...CIRCLE_OF_FIFTHS_MAJOR, ...CIRCLE_OF_FIFTHS_MINOR]) expect(circleName(c)).toBe(L.circleName(c as never));
  });
});

describe('romanToChord igual que la app actual', () => {
  const numerals = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii', 'V7', 'ii7', 'Imaj7', 'IVmaj7', 'bVII', 'bVI', 'bIII', 'i', 'iv', 'v', 'III', 'VI', 'VII', 'I*', 'V/7', 'xx'];
  const keys = [...SHARP_NOTES, ...FLAT_NOTES.filter((n) => n.length > 1)];
  for (const minor of [false, true]) {
    it(minor ? 'tonalidades menores' : 'tonalidades mayores', () => {
      let n = 0;
      for (const k of keys) for (const rn of numerals) { expect(romanToChord(rn, k, minor)).toBe(L.romanToChord(rn as never, k as never, minor as never)); n++; }
      expect(n).toBe(keys.length * numerals.length);
    });
  }
  it('opciones del constructor en Fa: con bemoles', () => {
    expect(progPickerOptions('F')).toEqual(['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'C7']);
  });
});

describe('escalas y familia de acordes', () => {
  it('notas de la escala', () => {
    expect(scaleNotes('A', 'pent_minor')).toEqual(['A', 'C', 'D', 'E', 'G']);
    expect(scaleNotes('Bb', 'major')).toEqual(['A#', 'C', 'D', 'D#', 'F', 'G', 'A']);
    expect(scaleNotes('E', 'blues')).toEqual(['E', 'G', 'A', 'A#', 'B', 'D']);
  });
  it('familia de Sol mayor y de Mi menor', () => {
    const g = fifthsInfo('G', 'major');
    expect(g.family.map((f) => `${f.deg}:${f.chord}`)).toEqual(['I:G', 'IV:C', 'V:D', 'vi:Em', 'ii:Am', 'iii:Bm']);
    expect(g.signature).toBe('1#');
    expect(g.relative).toEqual({ chord: 'Em', label: 'Rel. Menor' });
    const em = fifthsInfo('Em', 'minor');
    expect(em.family.map((f) => `${f.deg}:${f.chord}`)).toEqual(['i:Em', 'iv:Am', 'v:Bm', 'III:G', 'VI:C', 'VII:D']);
    expect(em.relative).toEqual({ chord: 'G', label: 'Rel. Mayor' });
  });
  it('cambiar de modo pasa a la relativa', () => {
    expect(fifthsRootForMode('D', 'minor')).toBe('Bm');
    expect(fifthsRootForMode('Fm', 'major')).toBe('G#');
    expect(fifthsRootForMode('Am', 'minor')).toBe('Am');
    // Si la tonalidad no está en ningún círculo, se queda en la primera (como fifthsInfo)
    expect(fifthsInfo('X', 'major').root).toBe('C');
  });
  it('constructor: casilla elegida, primera vacía o desplaza', () => {
    expect(addToProg(['C', null, 'Am', null], 'G', -1)).toEqual(['C', 'G', 'Am', null]);
    expect(addToProg(['C', 'G', 'Am', 'F'], 'Dm', -1)).toEqual(['G', 'Am', 'F', 'Dm']);
    expect(addToProg(['C', 'G', 'Am', 'F'], 'E7', 2)).toEqual(['C', 'G', 'E7', 'F']);
  });
});

describe('«Oír acorde»: cromagrama', () => {
  const SR = 48000, FFT = 4096;
  /** Espectro en dB con picos en las frecuencias dadas. */
  const spectrum = (freqs: number[], level = -20) => {
    const db = new Float32Array(FFT / 2).fill(-100);
    for (const f of freqs) db[Math.round(f / (SR / FFT))] = level;
    return db;
  };
  it('reconoce tríadas mayores y menores', () => {
    expect(chordFromSpectrum(spectrum([130.81, 164.81, 196]), SR, FFT).chord).toBe('C');
    expect(chordFromSpectrum(spectrum([110, 130.81, 164.81, 220]), SR, FFT).chord).toBe('Am');
    expect(chordFromSpectrum(spectrum([146.83, 185, 220, 293.66]), SR, FFT).chord).toBe('D');
  });
  it('silencio: nada', () => {
    const r = chordFromSpectrum(spectrum([]), SR, FFT);
    expect(r.score).toBe(0);
    expect(new ChordStabilizer().push(r)).toBeNull();
  });
  it('solo confirma tras 8 lecturas iguales seguidas, y una vez', () => {
    const s = new ChordStabilizer();
    const out: (string | null)[] = [];
    for (let i = 0; i < 7; i++) out.push(s.push({ chord: 'G', score: 1 }));
    out.push(s.push({ chord: 'Em', score: 1 }));
    for (let i = 0; i < 9; i++) out.push(s.push({ chord: 'Em', score: 1 }));
    expect(out.filter(Boolean)).toEqual(['Em']);
    expect(out.indexOf('Em')).toBe(14);
  });
});
