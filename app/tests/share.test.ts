import { describe, expect, it } from 'vitest';
import { encodeShareToken, legacyAppUrl, shareSetlist, shareSong } from '../src/features/song/share';
import { songCopyText } from '../src/features/song/copyText';
import { addTag, cleanTagLabel, removeTag } from '../src/features/song/tags';
import { loadLegacy, plain } from './legacy';
import type { Song } from '../src/data/types';

const L = loadLegacy() as unknown as Record<'encodeShareToken' | 'decodeShareToken' | 'cleanTagLabel', (...a: unknown[]) => any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const song: Song = { id: 7, title: 'Canción ñandú', artist: 'Árbol', submittedBy: '', submittedById: null, key: 'Am', content: '[Am]Hola [F]qué tal 🎸', tags: ['rock'],
  versions: [{ id: 'v-1', label: 'Principal', key: 'Am', content: '[Am]Hola [F]qué tal 🎸', votes: {} }] } as unknown as Song;

describe('compartir (igual que la app actual)', () => {
  it('el token es idéntico al de encodeShareToken y la app actual lo descodifica', () => {
    for (const obj of [{ kind: 'song', song: { title: 'ñ € 🎸', content: '[C]x\n[G]y' } }, { kind: 'setlist', setlistName: 'A/B+C', songs: [] }, { a: '?'.repeat(50) }]) {
      const tok = encodeShareToken(obj);
      expect(tok).toBe(L.encodeShareToken(obj));
      expect(plain(L.decodeShareToken(tok))).toEqual(obj);
    }
  });
  it('enlace a la app actual, código y texto como openShareModal', () => {
    const p = shareSong(song, song.versions[0]!, 'https://x.io/Trasteo/');
    const tok = encodeShareToken({ kind: 'song', song: { title: song.title, artist: 'Árbol', key: 'Am', tags: ['rock'], content: song.versions[0]!.content } });
    expect(p.url).toBe(`https://x.io/Trasteo/?trasteo_share=${encodeURIComponent(tok)}`);
    expect(p.code).toBe(`TRASTEO:${tok}`);
    expect(p.text).toBe(`Canción ñandú — Árbol\n${p.url}\nCódigo: ${p.code}`);
    expect(p.subtitle).toBe('Canción ñandú (Am)');
    const s = shareSetlist('Bolo', [{ song, version: song.versions[0]! }], 'https://x.io/Trasteo/');
    expect(plain(L.decodeShareToken(s.code.slice(8)))).toMatchObject({ kind: 'setlist', setlistName: 'Bolo', songs: [{ title: song.title }] });
  });
  it('la v3 en /Trasteo/v3/ enlaza a /Trasteo/', () => {
    expect(legacyAppUrl('/Trasteo/v3/', 'https://k.github.io')).toBe('https://k.github.io/Trasteo/');
    expect(legacyAppUrl('/', 'http://localhost:5173')).toBe('http://localhost:5173/');
  });
});

describe('copiar y etiquetas', () => {
  it('texto de copiar con transposición y notación', () => {
    expect(songCopyText('T', 'A', '[Am]Hola [F]tal', 2, 'english')).toBe('T — A\n\n[Bm]Hola [G]tal');
    expect(songCopyText('T', '', '[C]x', 0, 'latin')).toBe('T — \n\n[Do]x');
  });
  it('etiquetas: limpieza igual que cleanTagLabel, sin duplicados', () => {
    for (const raw of ['  ##Rock ', 'una etiqueta muy muy larga de verdad', '', '#']) expect(cleanTagLabel(raw)).toBe(L.cleanTagLabel(raw));
    expect(addTag(['Rock'], '#rock')).toEqual(['Rock']);
    expect(addTag(['Rock'], 'pop')).toEqual(['Rock', 'pop']);
    expect(removeTag(['a', 'b'], 'a')).toEqual(['b']);
  });
});
