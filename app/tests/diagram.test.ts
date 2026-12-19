import { describe, expect, it } from 'vitest';
import { chordDiagramSvg, type DiagramInstrument } from '../src/music/diagram';
import { loadLegacy } from './legacy';

const CHORDS = ['C', 'Am', 'F', 'G7', 'Bm', 'F#m', 'Bb', 'C#m7', 'Ebmaj7', 'D/F#', 'Gsus4', 'Adim', 'B7', 'Abm', 'E', 'Cadd9', 'Bm7b5', 'X'];
const INSTS: DiagramInstrument[] = ['guitar', 'ukulele', 'bass', 'piano'];
const accent = (s: number) => '#AC' + s;

describe('diagramas de acordes (buildChordDiagramSvg)', () => {
  const L = loadLegacy();
  for (const lefty of [false, true]) {
    it(`mismo SVG que la app actual${lefty ? ' (zurdos)' : ''}`, () => {
      L.setLeftHanded(lefty);
      let n = 0;
      for (const ch of CHORDS) for (const inst of INSTS) for (const [compact, dark] of [[false, false], [true, false], [true, true]] as const) {
        expect(chordDiagramSvg(ch, inst, { compact, darkBoard: dark, leftHanded: lefty, accent })).toBe((L.buildChordDiagramSvg as unknown as (...a: unknown[]) => string)(ch, inst, compact, dark));
        n++;
      }
      expect(n).toBe(CHORDS.length * 12);
    });
  }
});
