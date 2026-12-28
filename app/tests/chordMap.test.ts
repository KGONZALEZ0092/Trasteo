import { describe, expect, it } from 'vitest';
import { branches, keyFromChord, pathsFrom, sameChord, stepOptions } from '../src/features/compose/chordMap';

describe('mapa de acordes', () => {
  it('árbol desde C: como el del ejemplo (E7 → Am, B7 → Em, G7 → Cm)', () => {
    const b = branches('C');
    expect(b).toContainEqual({ bridge: 'E7', to: 'Am' });
    expect(b).toContainEqual({ bridge: 'B7', to: 'Em' });
    expect(b).toContainEqual({ bridge: 'G7', to: 'Cm' });
    expect(b).toContainEqual({ bridge: 'C7', to: 'F' });
    expect(b).toHaveLength(6);
  });
  it('árbol desde Am lleva a C (G7) y a F (C7)', () => {
    const b = branches('Am');
    expect(b).toContainEqual({ bridge: 'G7', to: 'C' });
    expect(b).toContainEqual({ bridge: 'C7', to: 'F' });
  });
  it('pasos desde F en La menor', () => {
    const o = stepOptions('F', keyFromChord('Am'));
    expect(o.some((x) => x.kind === 'seguro' && x.chord === 'Am')).toBe(true);
    expect(o.some((x) => x.kind === 'tension' && x.chord === 'E7')).toBe(true);
    expect(o.some((x) => x.kind === 'color' && x.chord === 'Bb')).toBe(true);
    expect(o.some((x) => sameChord(x.chord, 'F'))).toBe(false);
  });
  it('caminos: la cadencia andaluza desde Am', () => {
    const p = pathsFrom('Am', keyFromChord('Am'));
    expect(p.find((x) => x.name === 'Cadencia andaluza')?.chords).toEqual(['Am', 'G', 'F', 'E']);
  });
});
