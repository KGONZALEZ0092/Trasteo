import { describe, expect, it } from 'vitest';
import {
  addStat, allMidisOf, emptyStats, micMatches, missRate, octaveGoal, positionsOf, tempoAfter, weakNotes, midiAt, pickInterval, BASIC_INTERVALS, FRET_MODE_IDS,
  type FretSettings,
} from '../src/features/games/fretNotes';

const S: FretSettings = { mode: 'octaves', range: 'all', strings: [0, 1, 2, 3, 4, 5], naturals: true };

describe('Notas del mástil: modos nuevos', () => {
  it('tiene los seis modos', () => { expect(FRET_MODE_IDS).toEqual(['name', 'find', 'octaves', 'ear', 'tempo', 'interval']); });
  it('encuentra todas las posiciones de una nota', () => {
    const e = positionsOf(4, S); // Mi
    expect(e.some((p) => p.string === 0 && p.fret === 0)).toBe(true);
    expect(e.some((p) => p.string === 5 && p.fret === 12)).toBe(true);
    expect(e.every((p) => (midiAt(p) % 12) === 4)).toBe(true);
  });
  it('octavas: meta de 3 sitios, menos si el rango no da', () => {
    expect(octaveGoal(4, S)).toBe(3);
    expect(octaveGoal(4, S, true)).toBe(3);
    expect(octaveGoal(5, { ...S, range: 'low', strings: [0] })).toBe(1); // Fa en la 6ª, trastes 0–5: un solo sitio
  });
  it('micrófono: acepta la nota o un error de octava', () => {
    expect(micMatches(57, [57])).toBe(true);
    expect(micMatches(69, [57])).toBe(true);
    expect(micMatches(58, [57])).toBe(false);
    expect(allMidisOf(9).every((m) => m % 12 === 9)).toBe(true);
  });
  it('a tempo: sube 5 BPM cada cuatro aciertos seguidos', () => {
    expect(tempoAfter(60, 3)).toBe(60);
    expect(tempoAfter(60, 4)).toBe(65);
    expect(tempoAfter(160, 8)).toBe(160);
  });
  it('intervalos básicos con solo naturales', () => {
    for (let i = 0; i < 20; i++) expect(BASIC_INTERVALS).toContain(pickInterval(true));
  });
  it('mapa de calor y notas débiles', () => {
    let st = emptyStats();
    const p = { string: 0, fret: 3 };
    st = addStat(st, p, 7, false); st = addStat(st, p, 7, false); st = addStat(st, p, 7, true);
    st = addStat(st, null, 2, true); st = addStat(st, null, 2, true); st = addStat(st, null, 2, true);
    expect(missRate(st, p)).toBeCloseTo(2 / 3);
    expect(missRate(st, { string: 1, fret: 1 })).toBeNull();
    expect(weakNotes(st)).toEqual([7]);
  });
});
