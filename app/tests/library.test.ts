import { describe, expect, it } from 'vitest';
import type { Song } from '../src/data/types';
import { buildDemoSong } from '../src/features/library/demoSong';
import { availableTags, bestVotedVersion, filterSongs, isSongUnreviewed, type ListFilter } from '../src/features/library/filterSongs';
import { chordRowPieces, layoutSong } from '../src/music/songLayout';

const song = (id: number | string, title: string, artist: string, content: string, extra: Partial<Song> = {}): Song => ({
  id, title, artist, submittedBy: '', submittedById: null, key: 'C', content, tags: [],
  versions: [{ id: 'v-1', label: 'Original', key: 'C', content, votes: {} }], ...extra,
});
const SONGS = [
  song(1, 'Bajo el puente', 'Ana', '[C]agua clara'),
  song(2, 'Camino', 'Luis', '[G]bajo la luna', { tags: ['rumba'] }),
  song('x3', 'Árbol', 'Bajista', '[Am]nada'),
];
const base: ListFilter = { query: '', favoritesOnly: false, favorites: new Set(), tag: '', tab: 'all', stats: {} };
const ids = (f: Partial<ListFilter>) => filterSongs(SONGS, { ...base, ...f }).map((i) => i.song.id);

describe('lista de canciones (renderList)', () => {
  it('sin filtros devuelve todas en el orden del catálogo', () => expect(ids({})).toEqual([1, 2, 'x3']));
  it('busca sin tildes ni mayúsculas en título, artista y etiquetas; las coincidencias en la letra van al final', () => {
    expect(ids({ query: 'BAJO' })).toEqual([1, 2]);
    expect(ids({ query: 'baji' })).toEqual(['x3']);
    expect(filterSongs(SONGS, { ...base, query: 'bajo' }).map((i) => i.lyricHit)).toEqual([false, true]);
    expect(ids({ query: 'arbol' })).toEqual(['x3']);
    expect(ids({ query: 'rumba' })).toEqual([2]);
  });
  it('favoritas: compara los ids como texto (números del catálogo y textos guardados)', () => {
    expect(ids({ favoritesOnly: true, favorites: new Set(['1', 'x3']) })).toEqual([1, 'x3']);
  });
  it('etiqueta sin distinguir mayúsculas', () => expect(ids({ tag: 'RUMBA' })).toEqual([2]));
  it('recientes: solo las abiertas, de la más reciente a la más antigua', () => {
    expect(ids({ tab: 'recent', stats: { 1: { plays: 1, lastOpened: 10 }, x3: { plays: 2, lastOpened: 20 } } })).toEqual(['x3', 1]);
  });
  it('etiquetas disponibles sin # y con 18 caracteres como máximo', () => {
    expect(availableTags([song(9, 'a', 'b', '', { tags: ['#rock', ' ', 'unaetiquetamuylargadeverdad'] })])).toEqual(['rock', 'unaetiquetamuylarg']);
  });
  it('versión más votada; a igualdad, la primera', () => {
    const s = song(5, 't', 'a', '');
    s.versions = [{ id: 'a', label: 'A', key: 'C', content: '', votes: { u: 1 } }, { id: 'b', label: 'B', key: 'C', content: '', votes: { u: 1, v: 1 } }, { id: 'c', label: 'C', key: 'C', content: '', votes: { w: 2 } }];
    expect(bestVotedVersion(s).id).toBe('b');
  });
  it('sin revisar: aportada por alguien y sin votos públicos', () => {
    expect(isSongUnreviewed(song(1, 't', 'a', '', { submittedBy: 'x' }))).toBe(true);
    expect(isSongUnreviewed(song(1, 't', 'a', '', { submittedBy: 'x', publicVotes: 2 }))).toBe(false);
    expect(isSongUnreviewed(buildDemoSong())).toBe(false);
  });
});

describe('fila de acordes (Solo acordes)', () => {
  const row = (content: string) => {
    const line = layoutSong(content, { shift: 0, flats: false, easy: false }).lines[0]!;
    if (line.kind !== 'chords') throw new Error('no es línea de acordes');
    return chordRowPieces(line.segments, (c) => c).map((p) => p.pad + p.shown).join('');
  };
  it('coloca cada acorde en la columna de su letra', () => expect(row('[C]Hola que [G]tal')).toBe('C        G'));
  it('separa los acordes seguidos con un espacio', () => expect(row('[Am] [G] [F][E7]')).toBe('Am G F E7'));
  it('acorde largo que no cabe: un espacio de separación', () => expect(row('[Cmaj7]a[G]b')).toBe('Cmaj7 G'));
});
