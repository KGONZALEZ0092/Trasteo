// Construye app/public/audio/drums.mp3 + drums.json (percusión de la Banda) a partir de la
// «Versilian Community Sample Library» (VCSL), CC0 1.0: dominio público, uso comercial sin atribución.
// Origen: https://github.com/sgossner/VCSL
// Uso: UKE_DIR=<carpeta freepats/ukulele1> node tools/audio/build-drums-sprite.mjs <carpeta VCSL>   (necesita ffmpeg)
// El golpe 26 (golpe en la tapa, para la guitarra «Flamenca» de Ritmos) es de FreePats «ukulele1», también CC0.
// Cada golpe se normaliza (pico 1), se recorta desde el ataque y queda en un hueco de SLOT s con final suave.
// En drums.json, «midi» es el número del golpe (ver DRUM_HITS en src/audio/band.ts), no una nota.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(process.argv[2] || '');
const OUT = resolve(new URL('../../app/public/audio/', import.meta.url).pathname);
const RATE = 32000, SLOT = 1.2, PRE = 0.002, FADE = 0.4;
const I = 'Idiophones/Struck Idiophones/', M = 'Membranophones/Struck Membranophones/';
// Orden = número de golpe.
const HITS = [
  [M + 'Bass Drum 1/BDrumNew_hit_v5_rr1_Sum.wav', 0.45],       // 0 bombo
  [M + 'Bass Drum 1/BDrumNew_hit_v5_rr2_Sum.wav', 0.45],       // 1 bombo (alternativo)
  [M + 'Snare Drum, Modern 1/Snare2_HitSN_v7_rr1_Mid.wav', 0], // 2 caja
  [M + 'Snare Drum, Modern 1/Snare2_HitSN_v7_rr2_Mid.wav', 0], // 3 caja (alternativo)
  [M + 'Snare Drum, Modern 1/Snare2_stick_v1_rr1_Mid.wav', 0], // 4 aro
  [I + 'Hi-Hat Cymbal/HiHat_HitC_v3_rr1_Mid.wav', 0],          // 5 charles cerrado
  [I + 'Hi-Hat Cymbal/HiHat_HitC_v3_rr2_Mid.wav', 0],          // 6 charles cerrado (alternativo)
  [I + 'Hi-Hat Cymbal/HiHat_HitO_rr1_Mid.wav', 0],             // 7 charles abierto
  [I + 'Suspended Cymbal 1/susCymb1_hit_f1.wav', 0],           // 8 plato
  [I + 'Cajon/Cajon_hit2_f_rr1.wav', 0],                       // 9 cajón grave
  [I + 'Cajon/Cajon_hit2_f_rr2.wav', 0],                       // 10 cajón grave (alternativo)
  [I + 'Cajon/Cajon_hit1_fff_rr1.wav', 0],                     // 11 cajón agudo
  [I + 'Cajon/Cajon_hit1_fff_rr2.wav', 0],                     // 12 cajón agudo (alternativo)
  [I + 'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav', 0],      // 13 shaker
  [M + 'Tom 1/Stick/TomH_HitS_v3_rr1_Mid.wav', 0],             // 14 tom agudo
  [M + 'Tom 2/Stick/TomL_HitS_v3_rr1_Mid.wav', 0],             // 15 tom grave
  [M + 'Conga/Conga_HitN_v2_rr1_Sum.wav', 0],                  // 16 conga abierta
  [M + 'Conga/Conga_HitFM_v2_rr1_Sum.wav', 0],                 // 17 conga apagada
  [M + 'Conga/Tumba_HitN_v2_rr1_Sum.wav', 0],                  // 18 tumbadora
  [M + 'Bongos/BongoH_Hit1_v2_rr1_Mid.wav', 0],                // 19 bongó agudo
  [M + 'Bongos/BongoL_Hit1_v2_rr1_Mid.wav', 0],                // 20 bongó grave
  [I + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav', 0],            // 21 pandereta
  [I + 'Guiro/Guiro_Hit_rr1_Mid.wav', 0],                      // 22 güiro
  [I + 'Claves/Claves1_Hit_v2_rr1_Mid.wav', 0],                // 23 claves
  [I + 'Cowbells/Cowbell1_Normal_v2_rr1_Mid.wav', 0],          // 24 cencerro
  [I + 'Claps/Clap_rr1.wav', 0],                               // 25 palmas
  [process.env.UKE_DIR ? join(process.env.UKE_DIR, 'samples/body-tap.flac') : '', 0], // 26 golpe en la tapa (FreePats ukulele1, CC0)
  [M + 'Bass Drum 2/bassdrum_hit_ff.wav', 0.4],                // 27 bombo de concierto fortísimo (Dos manos)
  [M + 'Snare Drum, Modern 1/Snare2_HitSN_v9_rr1_Mid.wav', 0], // 28 caja a tope (Dos manos)
  [I + 'Slapstick/slapstick_rr1.wav', 0],                      // 29 látigo (chasquido de madera, Dos manos)
];
const decode = (file) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
};
const slotLen = Math.round(SLOT * RATE);
const out = [], map = [];
HITS.forEach(([file, cut], k) => {
  if (!file) throw new Error('Falta UKE_DIR (carpeta de freepats/ukulele1) para el golpe en la tapa');
  const x = decode(file.startsWith('/') ? file : join(SRC, file));
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  let on = x.findIndex((v) => Math.abs(v) > peak * 0.05);
  on = Math.max(0, on - Math.round(PRE * RATE));
  const slot = new Float32Array(slotLen);
  slot.set(x.subarray(on, on + slotLen));
  for (let i = 0; i < slotLen; i++) slot[i] /= peak;
  // El bombo es de orquesta (resuena mucho): se acorta a «cut» s para que suene a bombo de batería.
  const end = cut ? Math.round(cut * RATE) : slotLen;
  const fl = Math.round((cut ? cut * 0.6 : FADE) * RATE);
  for (let i = 0; i < slotLen; i++) {
    if (i >= end) slot[i] = 0;
    else if (i >= end - fl) slot[i] *= Math.cos(((i - (end - fl)) / fl) * Math.PI / 2) ** 2;
  }
  map.push({ midi: k, at: +(k * SLOT).toFixed(4), peak: 1 });
  out.push(slot);
});
const lead = new Float32Array(Math.round(0.1 * RATE));
const all = new Float32Array(lead.length + out.length * slotLen);
all.set(lead); out.forEach((s, k) => all.set(s, lead.length + k * slotLen));
mkdirSync(OUT, { recursive: true });
const raw = join(OUT, '.tmp.f32');
writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', join(OUT, 'drums.mp3')]);
execFileSync('rm', [raw]);
writeFileSync(join(OUT, 'drums.json'), JSON.stringify({
  source: 'Versilian Community Sample Library (https://github.com/sgossner/VCSL), CC0 1.0 Universal',
  rate: RATE, slot: SLOT, lead: 0.1, pre: PRE, samples: map,
}, null, 1));
console.log(map.length, 'golpes');
