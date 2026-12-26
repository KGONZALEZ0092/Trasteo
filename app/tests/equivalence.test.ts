// Pruebas de equivalencia: la lógica musical en TypeScript debe dar exactamente los mismos resultados
// que la app actual (index.html) para las mismas entradas. Así se garantiza la paridad funcional.
import { describe, expect, it } from 'vitest';
import * as M from '../src/music';
import { loadLegacy, plain } from './legacy';
import { CHORDS, SHIFTS, SONGS, TEXTS, TITLES } from './fixtures';

const L = loadLegacy();
// Llama a una función antigua con argumentos cualesquiera (el tipo no importa para comparar).
const call = (fn: (...a: never[]) => unknown, ...args: unknown[]) => plain((fn as (...a: unknown[]) => unknown)(...args));

describe('equivalencia con index.html · notas y acordes', () => {
  it('parseChordSymbol, normalizeRoot', () => {
    for (const c of CHORDS) {
      expect(M.parseChordSymbol(c), c).toEqual(call(L.parseChordSymbol, c));
      expect(M.normalizeRoot(c), c).toEqual(call(L.normalizeRoot, c));
    }
  });
  it('transposeChord en todos los desplazamientos', () => {
    for (const c of CHORDS) for (const s of SHIFTS) expect(M.transposeChord(c, s), `${c} ${s}`).toBe(call(L.transposeChord, c, s));
  });
  it('keyUsesFlats, spellPc, respellChord', () => {
    for (const c of CHORDS) for (const minor of [false, true]) expect(M.keyUsesFlats(c, minor), c).toBe(call(L.keyUsesFlats, c, minor));
    for (let pc = -14; pc < 26; pc++) for (const f of [false, true]) expect(M.spellPc(pc, f)).toBe(call(L.spellPc, pc, f));
    for (const c of CHORDS) for (const f of [false, true]) expect(M.respellChord(c, f), c).toBe(call(L.respellChord, c, f));
  });
  it('formatChordDisplay en notación americana y latina', () => {
    for (const n of ['english', 'latin'] as const) {
      L.setNotation(n);
      for (const c of CHORDS) expect(M.formatChordDisplay(c, n), `${n} ${c}`).toBe(call(L.formatChordDisplay, c));
    }
    L.setNotation('english');
  });
  it('noteToFreq', () => {
    for (const c of CHORDS) for (const o of [2, 3, 4, 5]) expect(M.noteToFreq(c, o)).toBe(call(L.noteToFreq, c, o));
  });
  it('getChordNotes, chordPitchClasses, chordQualityKey', () => {
    for (const c of CHORDS) {
      expect(M.getChordNotes(c), c).toEqual(call(L.getChordNotes, c));
      expect(M.chordPitchClasses(c), c).toEqual(call(L.chordPitchClasses, c));
      expect(M.chordQualityKey(M.parseChordSymbol(c).suffix), c).toBe(call(L.chordQualityKey, M.parseChordSymbol(c).suffix));
    }
  });
});

describe('equivalencia con index.html · digitaciones', () => {
  it('getChordVoicings, getChordFretShape, voicingFreqs', () => {
    for (const c of CHORDS) {
      expect(M.getChordVoicings(c), c).toEqual(call(L.getChordVoicings, c));
      const shape = M.getChordFretShape(c);
      expect(shape, c).toEqual(call(L.getChordFretShape, c));
      expect(M.voicingFreqs(shape), c).toEqual(call(L.voicingFreqs, shape));
    }
  });
  it('ukuleleShape, bassShape', () => {
    for (const c of CHORDS) {
      expect(M.ukuleleShape(c), c).toEqual(call(L.ukuleleShape, c));
      expect(M.bassShape(c), c).toEqual(call(L.bassShape, c));
    }
  });
});

describe('equivalencia con index.html · versión fácil', () => {
  it('simplifyChord, easyScore', () => {
    for (const c of CHORDS) {
      expect(M.simplifyChord(c), c).toBe(call(L.simplifyChord, c));
      expect(M.easyScore(c), c).toBe(call(L.easyScore, c));
    }
  });
  it('bestEasyCapo', () => {
    for (const s of SONGS) {
      const norm = M.normalizeSongContent(s);
      for (const t of SHIFTS) expect(M.bestEasyCapo(norm, t)).toBe(call(L.bestEasyCapo, norm, t));
    }
  });
});

describe('equivalencia con index.html · formato de canciones', () => {
  it('rawContentToBracketed', () => {
    for (const s of SONGS) expect(M.rawContentToBracketed(s), s).toBe(call(L.rawContentToBracketed, s));
  });
  it('convertChordsOverLyrics e importDetectKey', () => {
    // Mejora deliberada sobre la app antigua: el cifrado latino en MAYÚSCULAS (LAM, SOL, FA…) ahora se convierte
    // (ver «cifrado latino en mayúsculas» en catalog.test.ts), así que esas canciones ya no se comparan aquí.
    for (const s of SONGS.filter((x) => !/^(?:\s*(?:DO|RE|MI|FA|SOL|LA|SI)[#b]?\S*)+\s*$/m.test(x))) {
      const r = M.convertChordsOverLyrics(s);
      expect(r, s).toEqual(call(L.convertChordsOverLyrics, s));
      expect(M.importDetectKey(r.chords)).toBe(call(L.importDetectKey, r.chords));
    }
  });
  it('importNormalizeChord con todos los acordes', () => {
    for (const c of CHORDS) expect(M.importNormalizeChord(c), c).toBe(call(L.importNormalizeChord, c));
  });
  it('normalizeSongContent (también sobre la salida de rawContentToBracketed)', () => {
    for (const s of SONGS) {
      expect(M.normalizeSongContent(s), s).toBe(call(L.normalizeSongContent, s));
      const b = M.rawContentToBracketed(s);
      expect(M.normalizeSongContent(b), b).toBe(call(L.normalizeSongContent, b));
    }
  });
  it('transposeTabLine', () => {
    const lines = SONGS.flatMap((s) => s.split('\n')).concat(['e|--12--10--9--|', 'E|-0-1-2-|', 'b: 3-5-7', 'G |--15--', 'x|-1-']);
    for (const l of lines) for (const s of SHIFTS) expect(M.transposeTabLine(l, s), `${l} ${s}`).toBe(call(L.transposeTabLine, l, s));
  });
});

describe('equivalencia con index.html · textos', () => {
  it('normalizeTextForMatch, slugifyPublicPath', () => {
    for (const t of [...TEXTS, ...CHORDS]) {
      expect(M.normalizeTextForMatch(t)).toBe(call(L.normalizeTextForMatch, t));
      expect(M.slugifyPublicPath(t)).toBe(call(L.slugifyPublicPath, t));
    }
  });
  it('displaySongTitle', () => {
    for (const s of TITLES) expect(M.displaySongTitle(s), s.title).toBe(call(L.displaySongTitle, s));
  });
});
