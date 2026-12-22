import { describe, expect, it } from 'vitest';
import { BAND_RHYTHM, BAND_STYLES, bandRhythmPattern, bandRhythmVariations } from '../src/features/band/bandStyles';

describe('Banda: rasgueo de Ritmos', () => {
  it('cada estilo usa el patrón de su ritmo, en su compás', () => {
    for (const st of Object.keys(BAND_RHYTHM)) {
      const p = bandRhythmPattern(st, 0);
      expect(p, st).not.toBeNull();
      expect(p!.pat.length, st).toBe(BAND_STYLES[st]!.beats * BAND_STYLES[st]!.sub);
      bandRhythmVariations(st).forEach((_, k) => expect(bandRhythmPattern(st, k), st + k).not.toBeNull());
    }
    expect(bandRhythmPattern('rumba', 0)!.pat).toBe('D-U-X-U-D-U-X-U-');
    expect(bandRhythmPattern('rumba', 1)!.pat).toBe('A-U-X-U-A-U-X-U-');
    expect([...bandRhythmPattern('rumba', 0)!.acc]).toEqual([4, 12]);
  });
});

import { planGuitar } from '../src/audio/guitar';
import { RHYTHM_LIBRARY, rhythmDemo } from '../src/features/learn/rhythms';
describe('Funk y reggae: golpes cortados', () => {
  it('las notas del skank y del funk se apagan enseguida (no suenan 1,5 s)', () => {
    for (const id of ['reggae', 'onedrop', 'ska', 'funk', 'funkscratch']) {
      const plan = planGuitar(rhythmDemo(RHYTHM_LIBRARY.find((r) => r.id === id)!, 2, true).events);
      const longest = Math.max(...plan.voices.map((v) => v.end - v.t));
      expect(longest, id).toBeLessThan(0.25);
    }
  });
});
