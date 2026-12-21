// Ritmos nuevos, progresiones recomendadas, «Lento», sonido de acordes con la guitarra y medidor del micrófono.
import { describe, expect, it } from 'vitest';
import { RHYTHM_LIBRARY, rhythmChordAt, rhythmDemo } from '../src/features/learn/rhythms';
import { getChordVoicings, voicingFreqs } from '../src/music/voicings';
import { getChordNotes } from '../src/music/chords';
import { noteToFreq } from '../src/music/notes';
import { chordNotes } from '../src/audio/chordSound';
import { planGuitar, strumStrings } from '../src/audio/guitar';
import { levelFromSamples } from '../src/audio/micInput';

describe('Ritmos · progresiones y velocidad', () => {
  it('casi todos los ritmos con acordes proponen progresiones, y todos sus acordes tienen digitación de guitarra', () => {
    const withProgs = RHYTHM_LIBRARY.filter((r) => r.progs?.length);
    expect(withProgs.length).toBeGreaterThanOrEqual(45);
    for (const r of withProgs) for (const [name, chords] of r.progs!) {
      expect(name.length, r.id).toBeGreaterThan(2);
      expect(chords.length, `${r.id} ${name}`).toBeGreaterThanOrEqual(1);
      for (const c of chords) expect(getChordVoicings(c).length, `${r.id} ${name} ${c}`).toBeGreaterThan(0);
    }
    for (const id of ['funkscratch', 'funkdisco', 'funkminor', 'funkonechord', 'onedrop', 'doubleskank', 'rocksteady', 'soul'])
      expect(RHYTHM_LIBRARY.find((r) => r.id === id && r.cat === 'groove'), id).toBeTruthy();
  });
  it('al elegir una progresión, cada vuelta del ritmo suena con su acorde', () => {
    const r = RHYTHM_LIBRARY.find((x) => x.id === 'rumba')!;
    const bars = r.progs![0]![1];
    expect([0, 1, 2, 3, 4].map((c) => rhythmChordAt(r, c, 0, bars))).toEqual([bars[0], bars[1], bars[2], bars[3], bars[0]]);
    const d = rhythmDemo(r, 2, true, { bars });
    const cycle = r.beats * r.sub * d.stepSec;
    // Una vuelta por acorde: con 4 acordes hay 4 vueltas.
    expect(d.end).toBeCloseTo((4 * cycle) * 1000 + 300, 3);
  });
  it('«Lento» toca lo mismo al 70 % del tempo', () => {
    for (const r of RHYTHM_LIBRARY.slice(0, 10)) {
      const n = rhythmDemo(r, 2, true), s = rhythmDemo(r, 2, true, { tempo: 0.7 });
      expect(s.events.length).toBe(n.events.length);
      expect(s.stepSec).toBeCloseTo(n.stepSec / 0.7, 6);
    }
  });
});

describe('Sonido de acordes con la guitarra acústica', () => {
  it('mismas notas y el mismo reparto en el tiempo que el sonido de la app actual', () => {
    for (const c of ['C', 'G', 'Am', 'F', 'B7', 'Dm', 'E']) {
      const shape = getChordVoicings(c)[0]!.shape;
      for (const arp of [false, true]) {
        const mine = chordNotes(c, shape, arp);
        const legacy = voicingFreqs(shape).map((f, i) => ({ f, d: arp ? i * 0.12 : i * 0.018 }));
        expect(mine.map((n) => [n.freq.toFixed(3), n.delay.toFixed(3)])).toEqual(legacy.map((n) => [n.f.toFixed(3), n.d.toFixed(3)]));
        // Cada nota en su cuerda de la digitación.
        expect(mine.map((n) => n.string)).toEqual(shape.map((f, s) => (f < 0 ? -1 : s)).filter((s) => s >= 0));
      }
      const plain = chordNotes(c, null);
      expect(plain.map((n) => n.freq.toFixed(3))).toEqual(getChordNotes(c).map((n, i) => noteToFreq(n, i === 0 ? 3 : 4).toFixed(3)));
    }
  });
  it('dos notas a la vez nunca se cortan por caer en la misma cuerda', () => {
    const f = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    for (let m = 52; m < 76; m++) for (let k = 1; k <= 7; k++) {
      const notes = [{ freq: f(m), delay: 1 }, { freq: f(m + k), delay: 1 }];
      const st = strumStrings(notes);
      expect(st[0], `${m}+${k}`).not.toBe(st[1]);
      const plan = planGuitar(notes.map((n) => ({ ...n, duration: 0.9, velocity: 0.1 })));
      expect(plan.voices.every((v) => v.end - v.t > 0.5)).toBe(true);
    }
  });
});

describe('Medidor del micrófono', () => {
  it('silencio 0 %, señal fuerte cerca del 100 % y aviso al saturar', () => {
    const buf = new Float32Array(1024);
    expect(levelFromSamples(buf).level).toBe(0);
    buf.forEach((_, i) => { buf[i] = 0.01 * Math.sin(i / 5); });
    expect(levelFromSamples(buf).level).toBeCloseTo(1 - 40 / 60, 1);
    buf.forEach((_, i) => { buf[i] = Math.sin(i / 5); });
    const loud = levelFromSamples(buf);
    expect(loud.level).toBeGreaterThan(0.99); expect(loud.clip).toBe(true);
  });
});
