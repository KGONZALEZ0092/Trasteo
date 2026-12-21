// App actual: el Salto con micrófono («Palmas o guitarra») y la sensibilidad del micrófono.
//  · Con un micrófono simulado (WAV en bucle, un golpe cada 0,5 s) detecta un golpe por rasgueo de guitarra (fuerte y
//    flojo, con el acorde anterior aún sonando) y por palmada, siempre con el mismo retraso, y nada en silencio.
//    Se ignora el primer segundo, mientras el micrófono se ajusta al ruido de la sala.
//  · La sensibilidad de Ajustes (compartida con la v3) amplifica la entrada de todas las funciones con micrófono.
// Uso: node tools/qa/legacy-mic.js
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const { routes } = require('./lib');
const os = require('os');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-mic-'));
const SR = 48000, LEN = 8, PERIOD = 0.5; // un golpe cada 0,5 s (120 BPM)
function writeWav(name, gen) {
  const n = SR * LEN, buf = Buffer.alloc(44 + n * 2), data = new Float32Array(n);
  gen(data);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(data[i] * 32767))), 44 + i * 2);
  const f = path.join(DIR, name + '.wav'); fs.writeFileSync(f, buf); return f;
}
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// Rasgueo: 6 cuerdas (Mi mayor) escalonadas 8 ms, cada una con armónicos y caída de 1,2 s: el sonido se solapa.
function strums(data, amp) {
  const f0 = [82.4, 123.5, 164.8, 207.7, 246.9, 329.6];
  for (let k = 0; k * PERIOD < LEN; k++) {
    const t0 = k * PERIOD;
    f0.forEach((f, s) => {
      const st = Math.floor((t0 + s * 0.008) * SR);
      for (let i = 0; i < SR * 1.4 && st + i < data.length; i++) {
        const t = i / SR, env = Math.exp(-t / 0.45) * Math.min(1, i / 48);
        data[st + i] += amp / 6 * env * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.3 * Math.sin(6 * Math.PI * f * t));
      }
    });
  }
  for (let i = 0; i < data.length; i++) data[i] += (rnd() * 2 - 1) * 0.002; // ruido de sala
}
function claps(data, amp) {
  for (let k = 0; k * PERIOD < LEN; k++) {
    const st = Math.floor(k * PERIOD * SR);
    for (let i = 0; i < SR * 0.06 && st + i < data.length; i++) data[st + i] += amp * (rnd() * 2 - 1) * Math.exp(-i / SR / 0.012);
  }
  for (let i = 0; i < data.length; i++) data[i] += (rnd() * 2 - 1) * 0.002;
}
const CASES = [
  ['rasgueo-fuerte', (d) => strums(d, 0.5)],
  ['rasgueo-flojo', (d) => strums(d, 0.15)],
  ['palmas-fuertes', (d) => claps(d, 0.6)],
  ['palmas-flojas', (d) => claps(d, 0.12)],
  ['silencio', (d) => { for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * 0.002; }],
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra: JSON.stringify(extra) }) }); };
(async () => {
  for (const [name, gen] of CASES) {
    const wav = writeWav(name, gen);
    const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
    const page = await ctx.newPage();
    await routes(page, []);
    await page.goto('https://app.local/Trasteo/'); await page.waitForTimeout(1500);
    const r = await page.evaluate(async () => {
      document.getElementById('trasteo-intro-overlay')?.remove();
      const ok = await rcEnableClapMic();
      if (!ok) return { ok };
      await new Promise((res) => setTimeout(res, 1000)); // que se asiente el ruido de fondo
      const hits = []; const t0 = performance.now();
      await new Promise((res) => { const loop = () => { if (rcDetectClap()) hits.push((performance.now() - t0) / 1000); if (performance.now() - t0 < 8000) requestAnimationFrame(loop); else res(); }; loop(); });
      rcDisableClapMic();
      return { ok, hits: hits.map((h) => +h.toFixed(2)) };
    });
    const steady = (r.hits || []).filter((h) => h >= 1.0);
    const phases = steady.map((h) => h % PERIOD);
    const spread = phases.length ? Math.max(...phases) - Math.min(...phases) : 0;
    if (name === 'silencio') check(`${name}: ningún golpe`, (r.hits || []).length === 0, r.hits);
    else {
      check(`${name}: un golpe por cada uno (14 entre 1 s y 8 s)`, steady.length === 14, steady);
      check(`${name}: siempre con el mismo retraso (±30 ms)`, spread <= 0.06 && Math.max(...phases) < 0.15, phases.map((p) => p.toFixed(2)).join(' '));
    }
    await b.close();
  }
  // Sensibilidad: el selector de Ajustes guarda la misma clave que la v3 y la entrada se amplifica.
  {
    const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await routes(page, []);
    await page.goto('https://app.local/Trasteo/'); await page.waitForTimeout(1500);
    await page.evaluate(() => { document.getElementById('trasteo-intro-overlay')?.remove(); openSettingsModal(); });
    check('Ajustes: por defecto «Alta» (×3)', (await page.inputValue('#settings-mic-gain')) === '3');
    await page.selectOption('#settings-mic-gain', '12');
    const g = await page.evaluate(async () => { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); const n = micIn(ensureAudio(), s); const v = n.gain.value; s.getTracks().forEach((t) => t.stop()); return { stored: localStorage.getItem('trasteo_v3_mic_gain'), gain: v }; });
    check('Ajustes: «Máxima» se guarda en la clave de la v3 y amplifica ×12', g.stored === '12' && g.gain === 12, g);
    await page.goto('https://app.local/Trasteo/v3/'); await page.waitForTimeout(1200);
    if (await page.locator('#settings-header-btn').isVisible()) await page.click('#settings-header-btn');
    else { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.click('#bn-sheet .bn-panel > div:last-child > button:last-child'); }
    await page.waitForTimeout(300);
    check('La v3 muestra la misma sensibilidad', (await page.inputValue('#settings-mic-gain')) === '12');
    check('Sin errores de JavaScript', errs.length === 0, errs);
    await b.close();
  }
  for (const r of results) console.log(r.ok ? '✓' : '✗', r.name, r.ok ? '' : r.extra || '');
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);

})();
