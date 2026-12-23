import { describe, expect, it } from 'vitest';
import * as M from '../src/music';
import { loadLegacy, plain } from './legacy';
import { SHIFTS, SONGS } from './fixtures';

const L = loadLegacy();
const call = (fn: (...a: never[]) => unknown, ...args: unknown[]) => plain((fn as (...a: unknown[]) => unknown)(...args));

describe('layoutSong', () => {
  it('coloca cada acorde encima de la palabra que le sigue', () => {
    const { lines, uniqueChords } = M.layoutSong('[Am]Hola que [F]tal', { shift: 0, flats: false, easy: false });
    const line = lines[0]!;
    expect(line.kind).toBe('chords');
    if (line.kind !== 'chords') return;
    expect(line.segments).toEqual([
      { chord: 'Am', lyric: 'Hola ' }, { chord: null, lyric: 'que ' }, { chord: 'F', lyric: 'tal' },
    ]);
    expect(line.lyric).toBe('Hola que tal');
    expect(uniqueChords).toEqual(['Am', 'F']);
  });

  it('distingue secciones, texto y líneas de acordes', () => {
    const { lines } = M.layoutSong('[Estribillo]\n[G]\nsolo texto\n', { shift: 0, flats: false, easy: false });
    expect(lines.map((l) => l.kind)).toEqual(['section', 'chords', 'text', 'text']);
    expect(lines[0]).toMatchObject({ name: 'Estribillo' });
  });

  it('transpone con la ortografía de la tonalidad y aplica la versión fácil', () => {
    const tk = M.targetKey('Am', 5); // La menor + 5 = Re menor → bemoles
    expect(tk).toEqual({ key: 'Dm', flats: true });
    const { uniqueChords } = M.layoutSong('[Am]uno [F]dos [E7]tres [C#m]cuatro', { shift: 5, flats: tk.flats, easy: false });
    expect(uniqueChords).toEqual(['Dm', 'Bb', 'A7', 'Gbm']);
    expect(M.layoutSong('[Am7]uno [Bm7b5]dos [Cmaj7]tres', { shift: 0, flats: false, easy: true }).uniqueChords).toEqual(['Am', 'Bm', 'C']);
  });

  it('transpone los trastes de las tablaturas', () => {
    const { lines } = M.layoutSong('e|--3--5--|', { shift: 2, flats: false, easy: false });
    expect(lines[0]).toEqual({ kind: 'text', index: 0, text: 'e|--5--7--|' });
  });

  it('la letra reconstruida coincide con la línea original sin acordes', () => {
    for (const s of SONGS) {
      const norm = M.normalizeSongContent(s).split('\n');
      for (const line of M.layoutSong(s, { shift: 0, flats: false, easy: false }).lines) {
        if (line.kind !== 'chords') continue;
        const original = norm[line.index]!;
        expect(line.segments.map((g) => g.lyric).join('')).toBe(original.replace(M.SONG_CHORD_RE, ''));
        expect(line.lyric).toBe(original.replace(M.SONG_CHORD_RE, ''));
      }
    }
  });

  it('obtiene la misma secuencia de acordes que la app actual', () => {
    for (const s of SONGS) for (const shift of SHIFTS) for (const easy of [false, true]) for (const flats of [false, true]) {
      const legacyNorm = call(L.normalizeSongContent, s) as string;
      const expected: string[] = [];
      for (const m of legacyNorm.matchAll(M.SONG_CHORD_RE)) {
        let ch = call(L.respellChord, call(L.transposeChord, m[1], shift), flats) as string;
        if (easy) ch = call(L.simplifyChord, ch) as string;
        expected.push(ch);
      }
      const got = M.layoutSong(s, { shift, flats, easy }).lines.flatMap((l) => (l.kind === 'chords' ? l.chords : []));
      expect(got).toEqual(expected);
    }
  });

  it('reconoce acordes compuestos ([Bmsus2], [Bm7b5], [C°], [F#m7(b5)]) en vez de dejarlos como texto', () => {
    const l = M.layoutSong('infiern[Bmsus2]o [Bm7b5]uno [C°]dos [F#m7(b5)]tres', { shift: 0, flats: false, easy: false }).lines[0]!;
    expect(l.kind).toBe('chords');
    expect(l.kind === 'chords' && l.chords).toEqual(['Bmsus2', 'Bm7b5', 'C°', 'F#m7(b5)']);
  });
});
