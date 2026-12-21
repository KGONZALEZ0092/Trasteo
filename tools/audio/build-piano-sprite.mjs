// Construye app/public/audio/piano.mp3 + piano.json a partir de «Meta Piano»
// (Meta Open Sound, CC0 1.0: dominio público, uso comercial sin atribución).
// Origen: https://github.com/facebookincubator/Meta-open-sound (systems/instruments/meta-piano/ogg)
// Uso: node tools/audio/build-piano-sprite.mjs <carpeta ogg>   (necesita ffmpeg)
// Toma una nota cada 3 semitonos de Do2 a Do6 (17 notas) con intensidad media-fuerte (Vel03); cada nota se
// afina al tocar con la velocidad de reproducción (como mucho ±1,5 semitonos). Recorta desde el ataque, deja
// cada muestra en SLOT segundos con final suave y las une en un único MP3 (≈ 280 KB).
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(process.argv[2] || '');
const OUT = resolve(new URL('../../app/public/audio/', import.meta.url).pathname);
const RATE = 32000, SLOT = 2.2, PRE = 0.003, FADE = 0.6;
const NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const noteName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const decode = (file) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
};
const slotLen = Math.round(SLOT * RATE);
const out = [], map = [];
for (let midi = 36; midi <= 84; midi += 3) {
  const x = decode(join(SRC, `INSPiano_Vel03_${noteName(midi)}_01.ogg`));
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  let on = x.findIndex((v) => Math.abs(v) > peak * 0.05);
  on = Math.max(0, on - Math.round(PRE * RATE));
  const slot = new Float32Array(slotLen);
  slot.set(x.subarray(on, on + slotLen));
  const fl = Math.round(FADE * RATE);
  for (let i = 0; i < fl; i++) slot[slotLen - fl + i] *= Math.cos((i / fl) * Math.PI / 2) ** 2;
  map.push({ midi, at: +(out.length * SLOT).toFixed(4), peak: +peak.toFixed(4) });
  out.push(slot);
}
const lead = new Float32Array(Math.round(0.1 * RATE));
const all = new Float32Array(lead.length + out.length * slotLen);
all.set(lead); out.forEach((s, k) => all.set(s, lead.length + k * slotLen));
mkdirSync(OUT, { recursive: true });
const raw = join(OUT, '.tmp.f32');
writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', join(OUT, 'piano.mp3')]);
execFileSync('rm', [raw]);
writeFileSync(join(OUT, 'piano.json'), JSON.stringify({
  source: 'Meta Piano — Meta Open Sound (https://github.com/facebookincubator/Meta-open-sound), CC0 1.0 Universal',
  rate: RATE, slot: SLOT, lead: 0.1, pre: PRE, samples: map,
}, null, 1));
console.log(map.length, 'muestras');
