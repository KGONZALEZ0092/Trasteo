// Guitarra de «Ritmos», «Cómo tocarla» y arpegios: cuerda de cada nota, muestras reales (Meta Steel Guitar, CC0)
// y mezcla. Las muestras se comprueban decodificando el MP3 publicado (si hay ffmpeg en la máquina).
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { OPEN_STRINGS, freqToMidi, pickSample, planGuitar, strumStrings, type SampleManifest } from '../src/audio/guitar';
import { PLUCK_GAIN, karplusStrong } from '../src/audio/synth';
import { RHYTHM_LIBRARY, rhythmDemo, rhythmStrumAt, usesFunkStrum, usesSkankStrum, usesJazzComp } from '../src/features/learn/rhythms';
import { RHYTHM_ARPEGGIOS, arpeggioSchedule, arpeggioScheduleStrings } from '../src/music/arpeggios';
import { CHORD_SHAPES_GUITAR, getChordVoicings } from '../src/music/voicings';

const MAN = JSON.parse(readFileSync(new URL('../public/audio/guitar-steel.json', import.meta.url), 'utf8')) as SampleManifest;
const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const QUALS = ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'dim', 'aug', '6', '9', 'add9', 'm7b5'];
const CHORDS = [...new Set([...Object.keys(CHORD_SHAPES_GUITAR), ...ROOTS.flatMap((r) => QUALS.map((q) => r + q))])];

describe('cuerda de cada nota', () => {
  it('en los rasgueos ↓ ↑ ≋ ♩ de todos los acordes, cada nota suena en su cuerda real', () => {
    let total = 0;
    for (const c of CHORDS) {
      const v = getChordVoicings(c)[0]; if (!v) continue;
      for (const dir of ['D', 'U', 'R', 'P']) {
        const es = rhythmStrumAt(c, dir, 0, false, true).filter((e) => e.kind === 'string');
        // Mismas notas que sin cuerdas (lo que se compara con la app actual).
        expect(es.map(({ string: _s, ...e }) => e)).toEqual(rhythmStrumAt(c, dir, 0, false));
        const got = strumStrings(es);
        es.forEach((e, k) => { total++; expect(got[k], `${c} ${dir}`).toBe(e.string); expect(v.shape[e.string!]! >= 0).toBe(true); expect(Math.round(freqToMidi(e.freq))).toBe(OPEN_STRINGS[e.string!]! + v.shape[e.string!]!); });
      }
    }
    expect(total).toBeGreaterThan(2000);
  });

  it('sin cuerda indicada, la cuerda se deduce bien en los acordes sin cuerdas apagadas en medio', () => {
    let total = 0, ok = 0;
    for (const c of CHORDS) {
      const es = rhythmStrumAt(c, 'D', 0, false, true).filter((e) => e.kind === 'string');
      const got = strumStrings(es.map(({ string: _s, ...e }) => e));
      es.forEach((e, k) => { total++; if (got[k] === e.string) ok++; });
    }
    expect(ok / total).toBeGreaterThan(0.9);
  });

  it('los arpegios dicen su cuerda y el sonido sigue siendo el mismo que en la app actual', () => {
    for (const a of RHYTHM_ARPEGGIOS) for (const c of ['C', 'F', 'Bm', 'G7']) {
      const withS = arpeggioScheduleStrings(a, c, false);
      expect(withS.map(({ string: _s, ...p }) => p)).toEqual(arpeggioSchedule(a, c, false));
      withS.forEach((p) => expect(Math.round(freqToMidi(p.freq)) - OPEN_STRINGS[p.string]!).toBeGreaterThanOrEqual(0));
    }
  });
});

describe('muestras', () => {
  it('cubren cada nota de los acordes y arpegios afinando como mucho 1,5 semitonos', () => {
    let worst = 0, n = 0;
    for (const c of CHORDS) {
      const v = getChordVoicings(c)[0]; if (!v) continue;
      v.shape.forEach((f, s) => { if (f < 0) return; for (const vel of [0.085, 0.12]) {
        const p = pickSample(MAN, s, OPEN_STRINGS[s]! + f, vel); expect(p, c).not.toBeNull(); n++;
        worst = Math.max(worst, Math.abs(12 * Math.log2(p!.rate)));
        expect(p!.sample.layer).toBe(vel >= 0.11 ? 'hard' : 'mid');
      } });
    }
    expect(n).toBeGreaterThan(1000);
    expect(worst).toBeLessThanOrEqual(1.5 + 1e-9);
  });

  it('el reparto: volver a tocar una cuerda corta la anterior, ✕ apaga todas y no hay dos notas a la vez en una cuerda', () => {
    for (const r of RHYTHM_LIBRARY) {
      // El funk se toca distinto en la v3 (golpes cortos en las agudas y ✕ con cuerdas apagadas): se compara consigo mismo.
      const d = usesFunkStrum(r) || usesSkankStrum(r) || usesJazzComp(r) ? rhythmDemo(r, 2, true, { human: false }) : rhythmDemo(r, 2);
      const plan = planGuitar(rhythmDemo(r, 2, true, { human: false }).events);
      expect(plan.voices.filter((v) => !v.dead).length).toBe(d.events.filter((e) => e.kind === 'string').length);
      // ✕: tras apagar, la púa raspa las cuerdas muertas (notas cortísimas)
      for (const v of plan.voices.filter((x) => x.dead)) expect(v.end - v.t).toBeLessThan(0.05);
      expect(plan.drums.length).toBe(d.events.filter((e) => e.kind === 'drum').length);
      for (const s of OPEN_STRINGS.keys()) {
        const vs = plan.voices.filter((v) => v.string === s).sort((a, b) => a.t - b.t);
        vs.forEach((v, k) => { if (k) expect(vs[k - 1]!.end, r.id).toBeLessThanOrEqual(v.t + 1e-9); });
      }
      for (const m of plan.mutes) expect(plan.voices.some((v) => v.t < m - 1e-9 && v.end > m + 1e-9), r.id).toBe(false);
    }
  });

  const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  const decode = () => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL('../public/audio/guitar-steel.mp3', import.meta.url).pathname, '-ac', '1', '-ar', String(MAN.rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };

  it.skipIf(!hasFfmpeg)('cada muestra del MP3 suena en su nota, con su intensidad y sin pisar la siguiente', () => {
    const x = decode(), sr = MAN.rate;
    let on = 0; const pk0 = Math.max(...x.subarray(Math.round(MAN.lead * sr), Math.round((MAN.lead + 0.2) * sr)).map(Math.abs));
    while (Math.abs(x[on]!) < pk0 * 0.05) on++;
    const shift = on / sr - MAN.lead - MAN.pre;
    expect(shift).toBeGreaterThanOrEqual(-0.001); expect(shift).toBeLessThan(0.08);
    for (const s of MAN.samples) {
      const a = Math.round((MAN.lead + s.at + shift) * sr);
      const seg = x.subarray(a, a + Math.round(MAN.slot * sr));
      // Tono por autocorrelación (con la fundamental o la octava, según la cuerda).
      const f0 = 440 * Math.pow(2, (s.midi - 69) / 12); const lag0 = sr / f0;
      const ac = (lag: number) => { let v = 0; for (let n = 3000; n < 9000; n++) v += seg[n]! * seg[n + lag]!; return v; };
      let best = -Infinity, bestLag = 0;
      for (let lag = Math.floor(lag0 * 0.9); lag <= Math.ceil(lag0 * 1.1); lag++) { const v = ac(lag); if (v > best) { best = v; bestLag = lag; } }
      expect(Math.abs(12 * Math.log2(lag0 / bestLag)), `${s.midi}`).toBeLessThan(0.6);
      const pk = seg.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      expect(Math.abs(20 * Math.log10(pk / s.peak)), `${s.midi} pico`).toBeLessThan(2);
      // Lo que se toca de la ranura (slot − 0,2 s) no llega al ataque de la muestra siguiente.
      const tail = x.subarray(a + Math.round((MAN.slot - 0.2) * sr), a + Math.round(MAN.slot * sr));
      expect(tail.reduce((m, v) => Math.max(m, Math.abs(v)), 0), `${s.midi} final`).toBeLessThan(pk * 0.35);
    }
    const mean = (l: string) => MAN.samples.filter((s) => s.layer === l).reduce((a, s) => a + s.peak, 0) / MAN.samples.filter((s) => s.layer === l).length;
    expect(mean('hard')).toBeGreaterThan(mean('mid'));
  }, 60_000);

  it.skipIf(!hasFfmpeg)('con las muestras, los 92 ritmos suenan con un volumen parecido a la cuerda sintetizada y sin saturar', () => {
    const x = decode(), sr = MAN.rate;
    const peaks: Record<string, number> = {}; for (const l of ['mid', 'hard']) { const ls = MAN.samples.filter((s) => s.layer === l); peaks[l] = ls.reduce((a, s) => a + s.peak, 0) / ls.length; }
    let on = 0; const pk0 = Math.max(...x.subarray(Math.round(MAN.lead * sr), Math.round((MAN.lead + 0.2) * sr)).map(Math.abs)); while (Math.abs(x[on]!) < pk0 * 0.05) on++;
    const shift = on / sr - MAN.lead - MAN.pre;
    const rms = (y: Float32Array) => Math.sqrt(y.reduce((s, v) => s + v * v, 0) / y.length);
    let n = 0;
    for (const r of RHYTHM_LIBRARY) {
      const d = rhythmDemo(r, 2); if (!d.events.some((e) => e.kind === 'string')) continue; n++;
      const len = Math.ceil((d.end / 1000 + 2) * sr);
      const smp = new Float32Array(len), ks = new Float32Array(len);
      const plan = planGuitar(rhythmDemo(r, 2, true).events);
      for (const v of plan.voices) {
        const p = pickSample(MAN, v.string, v.midi, v.velocity)!;
        const g = v.velocity * 0.9 / peaks[p.sample.layer]!;
        const a = (MAN.lead + p.sample.at + shift) * sr; const s0 = Math.floor(v.t * sr);
        const outLen = Math.min(Math.floor((v.end - v.t + 0.08) * sr), Math.floor((MAN.slot - 0.2) * sr / p.rate));
        for (let i = 0; i < outLen && s0 + i < len; i++) { const pos = a + i * p.rate; const k = Math.floor(pos); const fr = pos - k; const env = i / sr > v.end - v.t ? Math.exp(-((i / sr) - (v.end - v.t)) / 0.025) : 1; smp[s0 + i]! += 0.85 * g * env * (x[k]! * (1 - fr) + x[k + 1]! * fr); }
        const kb = karplusStrong(v.freq, sr, 1.6); const gk = v.velocity * PLUCK_GAIN;
        for (let i = 0; i < Math.min(kb.length, Math.floor((v.end - v.t) * sr)) && s0 + i < len; i++) ks[s0 + i]! += 0.85 * gk * kb[i]!;
      }
      const ratio = rms(smp) / rms(ks);
      expect(ratio, r.id).toBeGreaterThan(0.35); expect(ratio, r.id).toBeLessThan(2.2);
      expect(smp.reduce((m, v) => Math.max(m, Math.abs(v)), 0), r.id).toBeLessThan(0.9);
    }
    expect(n).toBe(92);
  }, 60_000);

  it('toque humano: los golpes se mueven pocos milisegundos, suenan igual cada vez y los flojos no tocan el bajo', () => {
    for (const r of RHYTHM_LIBRARY) {
      const a = rhythmDemo(r, 2, true), b = rhythmDemo(r, 2, true), exact = rhythmDemo(r, 2, true, { human: false });
      expect(a.events).toEqual(b.events);
      const sa = a.events.filter((e) => e.kind === 'string'), se = exact.events.filter((e) => e.kind === 'string');
      expect(sa.length).toBeLessThanOrEqual(se.length);
      if (se.length) expect(sa.length, r.id).toBeGreaterThan(se.length * 0.7);
      const first = (ev: typeof a.events) => Math.min(...ev.filter((e) => e.kind === 'string').map((e) => e.delay));
      if (sa.length) expect(Math.abs(first(a.events) - first(exact.events)), r.id).toBeLessThan(0.012);
      for (const e of sa) expect(e.velocity).toBeLessThan(0.3);
    }
  });
});
