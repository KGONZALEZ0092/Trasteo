// Genera los WAV de la prueba del detector de acordes: 2 s de ruido de sala (para calibrar) y 6 rasgueos
// del acorde, uno por segundo, con la guitarra real de la app (muestras CC0). Uso: npx tsx chord-wav.ts <carpeta> C D …
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SR, renderStrums } from '../../app/tests/chordRender';

const [dir, ...chords] = process.argv.slice(2);
for (const ch of chords) {
  const { x } = renderStrums(Array(6).fill(ch), { source: 'samples', velocity: 0.7, gap: 1, noise: 0.003 });
  const lead = Math.round(SR * 1.5); // 0,5 s de renderStrums + 1,5 s más = 2 s antes del primer rasgueo
  const n = lead + x.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let seed = 11; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 * 2 - 1; };
  for (let i = 0; i < n; i++) {
    const v = i < lead ? r() * 0.003 : x[i - lead]!;
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), 44 + i * 2);
  }
  writeFileSync(join(dir!, `${ch}.wav`), buf);
}
