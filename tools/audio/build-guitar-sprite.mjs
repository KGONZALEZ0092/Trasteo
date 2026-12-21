// Construye app/public/audio/guitar-steel.mp3 + guitar-steel.json a partir de
// «Meta Steel Guitar» (Meta Open Sound, CC0 1.0: dominio público, uso comercial sin atribución).
// Origen: https://github.com/facebookincubator/Meta-open-sound (systems/instruments/meta-steel-guitar/ogg)
// Uso: node tools/audio/build-guitar-sprite.mjs <carpeta ogg>   (necesita ffmpeg)
// Toma, por cuerda, los trastes 0, 3, 6, 9 y 12 en dos intensidades (Vel02 media, Vel03 fuerte),
// recorta cada muestra desde su ataque, la deja en SLOT segundos con un final suave y las une
// en un único MP3 (una sola descarga y una sola decodificación en el móvil).
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(process.argv[2] || '');
const OUT = resolve(new URL('../../app/public/audio/', import.meta.url).pathname);
const RATE = 32000, SLOT = 1.6, PRE = 0.004, FADE = 0.45;
const NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const STRINGS = [['LowE', 40], ['A', 45], ['D', 50], ['G', 55], ['B', 59], ['HighE', 64]];
const FRETS = [0, 3, 6, 9, 12];
const LAYERS = ['Vel02', 'Vel03'];
const noteName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);

const decode = (file) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
};

const slotLen = Math.round(SLOT * RATE);
const out = [], map = [];
for (const layer of LAYERS) for (const [s, open] of STRINGS) for (const f of FRETS) {
  const midi = open + f;
  const file = join(SRC, `INSGuitarSteel_String${s}_${layer}_${noteName(midi)}_01.ogg`);
  const x = decode(file);
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  let on = x.findIndex((v) => Math.abs(v) > peak * 0.05);
  on = Math.max(0, on - Math.round(PRE * RATE));
  const slot = new Float32Array(slotLen);
  slot.set(x.subarray(on, on + slotLen));
  const fl = Math.round(FADE * RATE);
  for (let i = 0; i < fl; i++) slot[slotLen - fl + i] *= Math.cos((i / fl) * Math.PI / 2) ** 2;
  map.push({ string: STRINGS.findIndex((x) => x[0] === s), midi, layer: layer === 'Vel03' ? 'hard' : 'mid', at: +(out.length * SLOT).toFixed(4), peak: +peak.toFixed(4) });
  out.push(slot);
}
// Una ranura muda inicial para medir el retardo del codificador al decodificar.
const lead = new Float32Array(Math.round(0.1 * RATE));
const all = new Float32Array(lead.length + out.length * slotLen);
all.set(lead); out.forEach((s, k) => all.set(s, lead.length + k * slotLen));
mkdirSync(OUT, { recursive: true });
const raw = join(OUT, '.tmp.f32');
writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', join(OUT, 'guitar-steel.mp3')]);
execFileSync('rm', [raw]);
writeFileSync(join(OUT, 'guitar-steel.json'), JSON.stringify({
  source: 'Meta Steel Guitar — Meta Open Sound (https://github.com/facebookincubator/Meta-open-sound), CC0 1.0 Universal',
  rate: RATE, slot: SLOT, lead: 0.1, pre: PRE, strings: STRINGS.map((s) => s[1]), samples: map,
}, null, 1));
console.log(map.length, 'muestras');
