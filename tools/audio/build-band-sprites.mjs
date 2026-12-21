// Construye los instrumentos afinados de la Banda (app/public/audio/<id>.mp3 + .json), todos CC0 1.0:
//  · nylon     — «Meta Nylon Guitar», Meta Open Sound (https://github.com/facebookincubator/Meta-open-sound)
//  · epiano    — piano eléctrico FM (Yamaha TX81Z «FM Piano»), VCSL (https://github.com/sgossner/VCSL)
//  · vibes     — vibráfono (baquetas blandas), VCSL
//  · harmonica — armónica Hohner Special 20 en Do, VCSL
//  · sax       — saxo tenor sin vibrato, VCSL
//  · bass      — bajo eléctrico «Black and Blue Basses» (darkblack), Karoryfer Samples
//                (https://github.com/sfzinstruments/karoryfer.black-and-blue-basses)
//  · ukulele   — ukelele tenor, FreePats (https://github.com/freepats/ukulele1)
//  · electric  — guitarra eléctrica Gretsch (limpia), «Black And Green Guitars», Karoryfer Samples
//                (https://github.com/sfzinstruments/karoryfer.black-and-green-guitars)
// Uso: node tools/audio/build-band-sprites.mjs <carpeta Meta-open-sound> <carpeta VCSL> [<carpeta con bbb/, bgg/ y ukulele1/>] [ids…]   (necesita ffmpeg)
// La nota de cada muestra se mide (autocorrelación) y se corrige la octava del nombre si no coincide, porque
// las colecciones no numeran las octavas igual. Se queda una muestra cada ~3 semitonos.
import { execFileSync } from 'node:child_process';
import { writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const META = resolve(process.argv[2] || ''), VCSL = resolve(process.argv[3] || ''), EXT = resolve(process.argv[4] || '.');
const ONLY = process.argv.slice(5);
const OUT = resolve(new URL('../../app/public/audio/', import.meta.url).pathname);
const RATE = 32000, PRE = 0.003;
const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parseNote = (s) => { const m = /^([A-G])(s|#|b)?(-?\d)$/.exec(s.charAt(0).toUpperCase() + s.slice(1)); if (!m) return null; return 12 * (+m[3] + 1) + PCS[m[1]] + (m[2] === 's' || m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const decode = (file) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
function measureMidi(x, on) {
  const N = 4096, a = x.subarray(on + Math.round(0.08 * RATE), on + Math.round(0.08 * RATE) + N);
  if (a.length < N) return null;
  let best = 0, bl = 0; const r0 = a.reduce((s, v) => s + v * v, 0);
  for (let lag = Math.floor(RATE / 1400); lag < Math.min(N / 2, RATE / 38); lag++) {
    let s = 0; for (let i = 0; i < N - lag; i++) s += a[i] * a[i + lag];
    s /= r0; if (s > best) { best = s; bl = lag; }
  }
  return bl ? 69 + 12 * Math.log2(RATE / bl / 440) : null;
}
const INST = [
  { id: 'nylon', slot: 2.4, fade: 0.6, dir: join(META, 'systems/instruments/meta-nylon-guitar/ogg'), re: /^INSGuitarNylon_String[A-Za-z]+_Vel01Finger_([A-G]s?\d)_01\.ogg$/, lo: 40, hi: 76, src: 'Meta Nylon Guitar — Meta Open Sound, CC0 1.0' },
  { id: 'epiano', slot: 2.0, fade: 0.6, dir: join(VCSL, 'Electrophones/TX81Z/FM Piano'), re: /^FMPiano_([A-G]#?\d)_vl2\.wav$/, lo: 36, hi: 88, src: 'TX81Z FM Piano — VCSL, CC0 1.0' },
  { id: 'vibes', slot: 2.4, fade: 0.7, dir: join(VCSL, 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets'), re: /^Vibes_soft_([A-G]#?\d)_v2_rr1_Main\.wav$/, lo: 48, hi: 90, src: 'Vibraphone (soft mallets) — VCSL, CC0 1.0' },
  { id: 'harmonica', slot: 2.0, fade: 0.5, dir: join(VCSL, 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal'), re: /^Hohner-Special20_Normal_([A-G]#?\d)\.wav$/, lo: 55, hi: 90, src: 'Harmonica Hohner Special 20 (C) — VCSL, CC0 1.0' },
  { id: 'sax', slot: 2.0, fade: 0.5, dir: join(VCSL, 'Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato'), re: /^BrettTenor_NV_Main_([A-G]#?\d)_vl2_rr1\.wav$/, lo: 40, hi: 80, src: 'Tenor Saxophone (non-vibrato) — VCSL, CC0 1.0' },
  { id: 'bass', slot: 1.8, fade: 0.5, dir: join(EXT, 'bbb/Samples/darkblack/reg'), re: /^darkblack_([a-g]b?\d)_mf_rr1\.wav$/, lo: 28, hi: 60, src: 'Black and Blue Basses (darkblack) — Karoryfer Samples, CC0 1.0' },
  { id: 'ukulele', slot: 2.0, fade: 0.6, dir: join(EXT, 'ukulele1/samples'), re: /^([A-G]#?\d)\.flac$/, lo: 60, hi: 86, src: 'Ukulele (tenor) — FreePats, CC0 1.0' },
  { id: 'electric', slot: 2.4, fade: 0.6, dir: join(EXT, 'bgg/Samples/green/ord'), re: /^twang_([a-g]b?\d)_mf_rr1\.wav$/, lo: 40, hi: 80, src: 'Black And Green Guitars (green, Gretsch) — Karoryfer Samples, CC0 1.0' },
];
for (const inst of INST) {
  if (ONLY.length && !ONLY.includes(inst.id)) continue;
  if (!existsSync(inst.dir)) { console.log('falta', inst.dir); continue; }
  const cands = [];
  for (const f of readdirSync(inst.dir)) {
    const m = inst.re.exec(f); if (!m) continue;
    const named = parseNote(m[1]); if (named == null) continue;
    const x = decode(join(inst.dir, f));
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    let on = x.findIndex((v) => Math.abs(v) > peak * 0.05);
    const meas = measureMidi(x, on);
    // Octava: la que deja el nombre más cerca de lo medido (la nota dentro de la octava se fía del nombre).
    let midi = named;
    if (meas != null) { const k = Math.round((meas - named) / 12); if (Math.abs(meas - (named + 12 * k)) < 1.2) midi = named + 12 * k; }
    if (midi < inst.lo - 2 || midi > inst.hi + 2) continue;
    if (cands.some((c) => c.midi === midi)) continue;
    cands.push({ midi, x, on, peak, f, meas });
  }
  cands.sort((a, b) => a.midi - b.midi);
  // Una cada ~3 semitonos.
  const pick = []; for (const c of cands) if (!pick.length || c.midi - pick[pick.length - 1].midi >= 3) pick.push(c);
  const slotLen = Math.round(inst.slot * RATE), fl = Math.round(inst.fade * RATE);
  const lead = Math.round(0.1 * RATE);
  const all = new Float32Array(lead + pick.length * slotLen); const map = [];
  pick.forEach((c, k) => {
    const st = Math.max(0, c.on - Math.round(PRE * RATE));
    const slot = c.x.slice(st, st + slotLen);
    for (let i = 0; i < fl; i++) { const j = slotLen - fl + i; if (j < slot.length) slot[j] *= Math.cos((i / fl) * Math.PI / 2) ** 2; }
    all.set(slot, lead + k * slotLen);
    map.push({ midi: c.midi, at: +(k * inst.slot).toFixed(4), peak: +c.peak.toFixed(4) });
  });
  const raw = join(OUT, '.tmp.f32'); writeFileSync(raw, Buffer.from(all.buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', join(OUT, inst.id + '.mp3')]);
  execFileSync('rm', [raw]);
  writeFileSync(join(OUT, inst.id + '.json'), JSON.stringify({ source: inst.src, rate: RATE, slot: inst.slot, lead: 0.1, pre: PRE, samples: map }, null, 1));
  console.log(inst.id, pick.length, 'muestras', pick.map((c) => `${c.midi}${c.meas != null ? '(' + c.meas.toFixed(1) + ')' : ''}`).join(' '));
}
