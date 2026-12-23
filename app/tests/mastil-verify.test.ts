// Héroe del Mástil: verificar el acorde esperado en vez de reconocer cualquier acorde.
import { describe, expect, it } from 'vitest';
import { chordDecision, chordTpl, verifyExpected } from '../src/features/games/mastilMic';

const mix = (a: string, wa: number, b: string, wb: number) => {
  const x = chordTpl(a), y = chordTpl(b), out = new Float32Array(12);
  for (let i = 0; i < 12; i++) out[i] = x[i]! * wa + y[i]! * wb;
  const n = Math.hypot(...out); return out.map((v) => v / n);
};
const pool = [{ label: 'C', isChord: true }, { label: 'Am', isChord: true }, { label: 'F', isChord: true }, { label: 'G', isChord: true }];

describe('Mástil · verificación del acorde esperado', () => {
  it('un C limpio cuenta cuando tocaba C', () => {
    expect(verifyExpected(chordTpl('C'), [{ lane: 0, label: 'C' }], pool)?.lane).toBe(0);
  });
  it('un C limpio no cuenta cuando tocaba Am', () => {
    expect(verifyExpected(chordTpl('C'), [{ lane: 1, label: 'Am' }], pool)).toBeNull();
  });
  it('un C dudoso (con algo de Am) cuenta como C si tocaba C, aunque el reconocimiento abierto no se decida', () => {
    const c = mix('C', 0.5, 'Am', 0.5);
    expect(chordDecision(c, pool)).toBeNull(); // antes: no se decidía y el rasgueo no contaba
    expect(verifyExpected(c, [{ lane: 0, label: 'C' }], pool)?.label).toBe('C');
  });
  it('un acorde de otra familia (G) no cuenta cuando tocaba C', () => {
    expect(verifyExpected(chordTpl('G'), [{ lane: 0, label: 'C' }], pool)).toBeNull();
  });
});
