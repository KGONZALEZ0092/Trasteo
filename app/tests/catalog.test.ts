// Equivalencia sobre canciones reales del catálogo. Opcional: solo se ejecuta si TRASTEO_CATALOG_JSON apunta a un
// JSON [{ title, raw_content }] descargado de Supabase. Las letras no se guardan en el repositorio (derechos de autor).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as M from '../src/music';
import { loadLegacy, plain } from './legacy';

const file = process.env.TRASTEO_CATALOG_JSON;
const songs: { title: string; raw_content: string | null }[] = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];

describe.skipIf(!songs.length)('equivalencia con index.html · catálogo real', () => {
  const L = loadLegacy();
  const call = (fn: (...a: never[]) => unknown, ...args: unknown[]) => plain((fn as (...a: unknown[]) => unknown)(...args));
  it(`procesa igual las ${songs.length} canciones (formato, versión fácil, conversión, tablaturas)`, () => {
    for (const s of songs) {
      const raw = s.raw_content ?? '';
      const bracketed = M.rawContentToBracketed(raw);
      expect(bracketed, s.title).toBe(call(L.rawContentToBracketed, raw));
      const norm = M.normalizeSongContent(bracketed);
      expect(norm, s.title).toBe(call(L.normalizeSongContent, bracketed));
      expect(M.convertChordsOverLyrics(raw), s.title).toEqual(call(L.convertChordsOverLyrics, raw));
      for (const t of [-5, -2, 0, 1, 3, 7]) expect(M.bestEasyCapo(norm, t), s.title).toBe(call(L.bestEasyCapo, norm, t));
      for (const line of norm.split('\n')) for (const t of [-2, 3]) expect(M.transposeTabLine(line, t)).toBe(call(L.transposeTabLine, line, t));
      const chords = [...norm.matchAll(M.SONG_CHORD_RE)].map((m) => m[1]!);
      for (const c of chords) for (const t of [-3, 2, 5]) expect(M.transposeChord(c, t)).toBe(call(L.transposeChord, c, t));
    }
  });
});

describe('cifrado latino en mayúsculas (fotos y cancioneros)', () => {
  it('convierte SIm, MIm, LA, RE y FA# a cifrado americano', async () => {
    const { convertChordsOverLyrics, importNormalizeChord } = await import('../src/music/songFormat');
    expect(['SIm', 'MIm', 'LA', 'RE', 'FA#', 'SOL7', 'LAM', 'DO/SOL'].map((x) => importNormalizeChord(x))).toEqual(['Bm', 'Em', 'A', 'D', 'F#', 'G7', 'Am', 'C/G']);
    const r = convertChordsOverLyrics('SIm\nYo que vivo en la luna\nLA\nmi granito de arena');
    expect(r.text).toBe('[Bm]Yo que vivo en la luna\n[A]mi granito de arena');
    expect(convertChordsOverLyrics('La casa\nde mi abuela').converted).toBe(0);
  });
});

import { ocrFixChordLines } from '../src/features/contrib/ocr';
describe('foto: línea de acordes encima de la letra', () => {
  it('corrige confusiones del lector solo en las líneas de acordes', () => {
    const t = ['(      6          Arn  F', '  Camino por la orilla del mar', 'La casa de mi abuela es grande'].join('\n');
    expect(ocrFixChordLines(t).split('\n')).toEqual(['C      G          Am   F', '  Camino por la orilla del mar', 'La casa de mi abuela es grande']);
  });
});
