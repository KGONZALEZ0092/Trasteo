import { describe, expect, it } from 'vitest';
import { TWO_LANE_ALL, TWO_LANE_PRESETS } from '../src/features/games/percussion';
import { RHYTHM_LIBRARY } from '../src/features/learn/rhythmData';

describe('Dos manos: ritmos de Aprende', () => {
  it('incluye los patrones de percusión y todos los ritmos', () => {
    expect(TWO_LANE_ALL.length).toBe(TWO_LANE_PRESETS.length + RHYTHM_LIBRARY.length);
  });
  it('cada ritmo tiene golpes en los dos carriles, dentro del ciclo y sin chocar', () => {
    for (const p of TWO_LANE_ALL) {
      expect(p.a.length, p.id).toBeGreaterThan(0);
      expect(p.b.length, p.id).toBeGreaterThan(0);
      for (const t of [...p.a, ...p.b]) { expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThan(p.beats + 0.001); }
      if (p.id.startsWith('r-')) for (const t of p.b) expect(p.a.includes(t), p.id).toBe(false);
    }
  });
  it('la rumba marca sus acentos en el carril grave', () => {
    const r = RHYTHM_LIBRARY.find((x) => x.cat === 'flamenco')!;
    const p = TWO_LANE_ALL.find((x) => x.id === 'r-' + r.id)!;
    expect(p.a.length).toBeGreaterThanOrEqual(2);
    console.log(p.id, p.bpm, 'A', p.a.join(','), 'B', p.b.join(','));
  });
});
