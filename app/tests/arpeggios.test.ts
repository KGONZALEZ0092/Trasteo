// El diccionario de acordes y los arpegios por ritmo dan lo mismo que la app actual.
import { describe, expect, it } from 'vitest';
import { loadLegacy, plain } from './legacy';
import {
  ARPEGGIO_CATS, ARPEGGIO_QUICK_CHORDS, RHYTHM_ARPEGGIOS, arpStepTargets, arpeggioSchedule, buildArpeggioTabHtml,
  explorerChordList, getChordBassStrings, prefRoot,
} from '../src/music/arpeggios';

const L = loadLegacy();
// Las funciones de la app actual reciben cualquier valor: aquí se llaman sin tipos.
const call = (name: keyof typeof L, ...args: unknown[]) => (L[name] as unknown as (...a: unknown[]) => unknown)(...args);
const CHORDS = [...explorerChordList(), ...ARPEGGIO_QUICK_CHORDS, 'C7', 'Fmaj7', 'Bm7b5', 'F#m', 'Bbm', 'Ebmaj7', 'G#dim', 'Asus4', 'D/F#'];

describe('Diccionario y arpegios', () => {
  it('los datos de los 40 arpegios y sus categorías son los de la app actual', () => {
    expect(RHYTHM_ARPEGGIOS).toHaveLength(40);
    expect(RHYTHM_ARPEGGIOS).toEqual(plain(L.RHYTHM_ARPEGGIOS));
    expect(ARPEGGIO_CATS).toEqual(plain(L.ARPEGGIO_CATS));
  });
  it('la lista de 24 acordes y el nombre preferido de cada raíz', () => {
    expect(explorerChordList()).toEqual(['C', 'Cm', 'C#', 'C#m', 'D', 'Dm', 'Eb', 'Ebm', 'E', 'Em', 'F', 'Fm', 'F#', 'F#m', 'G', 'Gm', 'Ab', 'Abm', 'A', 'Am', 'Bb', 'Bbm', 'B', 'Bm']);
    for (const r of ['C', 'Db', 'D#', 'Eb', 'Gb', 'G#', 'Ab', 'A#', 'Bb', 'B', 'c', 'f#']) expect(prefRoot(r)).toBe(call('prefRoot', r));
  });
  it('bajos, pasos, tablatura y notas que suenan, para cada arpegio y acorde', () => {
    let n = 0;
    for (const ch of CHORDS) {
      expect(getChordBassStrings(ch)).toEqual(plain(call('getChordBassStrings', ch)));
      for (const arp of RHYTHM_ARPEGGIOS) {
        const { primary, secondary } = getChordBassStrings(ch);
        for (const st of arp.steps) expect(arpStepTargets(st, primary, secondary)).toEqual(plain(call('arpStepTargets', st, primary, secondary)));
        expect(buildArpeggioTabHtml(arp, ch)).toBe(call('buildArpeggioTabHtml', arp, ch));
        for (const slow of [false, true]) {
          expect(arpeggioSchedule(arp, ch, slow)).toEqual(plain(L.arpeggioPlucks(ch, slow, arp.id)));
          n++;
        }
      }
    }
    expect(n).toBe(CHORDS.length * 40 * 2);
  });
});
