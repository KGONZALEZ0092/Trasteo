import { describe, expect, it } from 'vitest';
import { RHYTHM_LIBRARY, RHYTHM_VARIATIONS, rhythmDemo, rhythmVariant, usesFlamencoStrum } from '../src/features/learn/rhythms';

describe('Ritmos · variaciones', () => {
  it('cada variación ocupa el compás entero y solo usa golpes conocidos', () => {
    let n = 0;
    for (const [id, vs] of Object.entries(RHYTHM_VARIATIONS)) {
      const r = RHYTHM_LIBRARY.find((x) => x.id === id);
      expect(r, id).toBeTruthy();
      for (const [name, strum] of vs) { expect(strum.length, `${id} ${name}`).toBe(r!.beats * r!.sub); expect(strum).toMatch(/^[DUXPRApu\-]+$/); n++; }
    }
    expect(n).toBeGreaterThan(80);
  });
  it('la rumba con abanico suena con tres golpes en cada ⟲', () => {
    const r = rhythmVariant(RHYTHM_LIBRARY.find((x) => x.id === 'rumba')!, 1);
    const base = rhythmDemo(RHYTHM_LIBRARY.find((x) => x.id === 'rumba')!, 1, true, { flamenco: true }).events.length;
    const ab = rhythmDemo(r, 1, true, { flamenco: usesFlamencoStrum(r) }).events.length;
    expect(ab).toBeGreaterThan(base);
  });
});
