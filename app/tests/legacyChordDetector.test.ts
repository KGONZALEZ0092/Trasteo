// chord-detector.js (Trasteo clásico) debe ser exactamente el detector de la v3 transpilado: si cambia
// app/src/audio/ChordDetector.ts hay que regenerarlo con `node tools/legacy/build-chord-detector.mjs`.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error módulo .mjs de herramientas, sin tipos
import { buildLegacyChordDetector } from '../../tools/legacy/build-chord-detector.mjs';
import * as V3 from '../src/audio/ChordDetector';

describe('detector de acordes de Trasteo clásico', () => {
  const committed = readFileSync(new URL('../../chord-detector.js', import.meta.url), 'utf8');
  it('está generado desde ChordDetector.ts y al día', () => {
    expect(committed).toBe(buildLegacyChordDetector());
  });
  it('expone lo mismo que la v3 y da los mismos resultados', () => {
    const win: { TrasteoChord?: typeof V3 } = {};
    new Function('window', committed)(win);
    const L = win.TrasteoChord!;
    expect(Object.keys(L).sort()).toEqual(Object.keys(V3).sort());
    const chroma = new Float32Array([0.1, 0, 0.6, 0, 0.1, 0, 0.3, 0, 0, 0.7, 0, 0.05]);
    for (const ch of ['C', 'D', 'Am', 'Em7', 'G7']) {
      expect(L.cosineSimilarity(chroma, L.chordTemplate(ch))).toBeCloseTo(V3.cosineSimilarity(chroma, V3.chordTemplate(ch)), 6);
      expect(L.bestRival(chroma, ch)).toEqual(V3.bestRival(chroma, ch));
    }
  });
});
