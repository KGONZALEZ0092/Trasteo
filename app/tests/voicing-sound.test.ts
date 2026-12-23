// Cada forma de un acorde (abierto, cejilla en el 3, cejilla en el 8…) suena con sus propias notas.
import { describe, expect, it } from 'vitest';
import { chordNotes } from '../src/audio/chordSound';
import { getChordVoicings } from '../src/music/voicings';

describe('formas del acorde', () => {
  it('las tres formas de C suenan distinto', () => {
    const vs = getChordVoicings('C');
    expect(vs.length).toBeGreaterThanOrEqual(3);
    const sets = vs.map((v) => chordNotes('C', v.shape, false).map((n) => Math.round(n.freq)).sort((a, b) => a - b).join(','));
    expect(new Set(sets).size).toBe(vs.length);
  });
});
