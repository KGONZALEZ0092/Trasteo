import { describe, expect, it } from 'vitest';
import { normalizeChordInput, parseBracketLines, placeChord, removeChord, serializeBracketLines } from '../src/features/contrib/chordEditor';

describe('editor de acordes arrastrables', () => {
  it('valida acordes y acepta Do/Re/Mi', () => {
    for (const c of ['Am', 'C', 'F#m7b5', 'Cmaj7', 'G/B', 'Bmsus2', 'D7sus4', 'Cadd9', 'E7(#9)', 'Bb', 'Asus2']) expect(normalizeChordInput(c)).toBe(c);
    expect(normalizeChordInput('am')).toBe('Am');
    expect(normalizeChordInput('Lam')).toBe('Am');
    expect(normalizeChordInput('Sol7')).toBe('G7');
    expect(normalizeChordInput('Re/Fa#')).toBe('D/F#');
    for (const bad of ['', 'hola', 'H', 'Amm7x', 'C/', 'X7', 'Do re']) expect(normalizeChordInput(bad)).toBeNull();
  });
  it('ida y vuelta sin perder nada', () => {
    const src = '[Am]Para bailar la [G]bamba\n\nse ne[C]cesita\n[D]';
    expect(serializeBracketLines(parseBracketLines(src))).toBe(src);
  });
  it('mueve, sustituye y quita acordes', () => {
    let l = parseBracketLines('[Am]hola que tal');
    l = placeChord(l, 0, 5, 'G');
    expect(serializeBracketLines(l)).toBe('[Am]hola [G]que tal');
    l = placeChord(l, 0, 8, 'G', { li: 0, ci: 1 });
    expect(serializeBracketLines(l)).toBe('[Am]hola que[G] tal');
    l = placeChord(l, 0, 0, 'C');
    expect(serializeBracketLines(l)).toBe('[C]hola que[G] tal');
    l = removeChord(l, 0, 0);
    expect(serializeBracketLines(l)).toBe('hola que[G] tal');
    l = placeChord(l, 0, 16, 'E');
    expect(serializeBracketLines(l)).toBe('hola que[G] tal    [E]');
  });
});
