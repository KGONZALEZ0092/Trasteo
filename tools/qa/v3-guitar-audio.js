// Guitarra de la v3 (Ritmos, «Cómo tocarla» y arpegios del diccionario): graba lo que de verdad sale por el
// altavoz (lo que llega a la salida del contexto de audio) y comprueba que:
//  · suena con las muestras grabadas (Meta Steel Guitar, CC0) y se descargan una sola vez;
//  · en cada rasgueo se oyen las notas de su acorde (cromagrama), es decir, cada nota sale de su muestra;
//  · no satura y no queda en silencio; «Parar»/cambiar de pestaña corta el sonido programado;
//  · sin las muestras (sin conexión) suena la guitarra sintetizada, también con las notas del acorde.
// Uso: (cd app && npm run build) && node tools/qa/v3-guitar-audio.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal, [G]cómo [E]va', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const ORIGIN = 'https://app.local';

// Graba la salida real: todo lo que se conecta al destino del contexto pasa también por un grabador.
const RECORDER = () => {
  window.__trasteoGuitar = []; window.__rec = []; window.__sampleFetches = 0;
  const of = window.fetch; window.fetch = (u, ...r) => { if (String(u).includes('guitar-steel.mp3')) window.__sampleFetches++; return of(u, ...r); };
  const conn = AudioNode.prototype.connect;
  const taps = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...r) {
    if (dest instanceof AudioDestinationNode) {
      const ctx = dest.context; let tap = taps.get(ctx);
      if (!tap) {
        tap = ctx.createScriptProcessor(4096, 1, 1);
        tap.onaudioprocess = (e) => { const x = e.inputBuffer.getChannelData(0); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); if (pk > 1e-5) window.__rec.push({ at: e.playbackTime, sr: ctx.sampleRate, d: Array.from(x) }); };
        conn.call(tap, dest); taps.set(ctx, tap);
      }
      conn.call(this, tap);
    }
    return conn.call(this, dest, ...r);
  };
};

const PCN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Energía de cada clase de nota (Goertzel sobre las notas MIDI 40–88) en un trozo con ventana de Hann.
function chroma(x, sr) {
  const n = x.length, w = x.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  const c = new Array(12).fill(0);
  for (let m = 40; m <= 88; m++) {
    const f = 440 * Math.pow(2, (m - 69) / 12), k = 2 * Math.cos((2 * Math.PI * f) / sr);
    let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const s0 = w[i] + k * s1 - s2; s2 = s1; s1 = s0; }
    c[m % 12] += s1 * s1 + s2 * s2 - k * s1 * s2;
  }
  return c;
}
function analyse(rec, log) {
  if (!rec.length) return { windows: 0, good: 0, peak: 0, rms: 0, bad: ['sin sonido'] };
  rec.sort((a, b) => a.at - b.at);
  const sr = rec[0].sr, t0 = rec[0].at; const len = Math.round((rec[rec.length - 1].at - t0) * sr) + 4096;
  const y = new Float32Array(len); for (const r of rec) y.set(r.d, Math.round((r.at - t0) * sr));
  let peak = 0, e = 0; for (const v of y) { peak = Math.max(peak, Math.abs(v)); e += v * v; }
  // Rasgueos: notas seguidas (≤ 30 ms). Los rasgueos seguidos del mismo acorde forman un tramo; se analiza cada
  // tramo entero (desde su primer rasgueo hasta el cambio de acorde) para distinguir bien hasta las notas graves.
  const notes = [...log].sort((p, q) => p.at - q.at); const strums = [];
  for (const g of notes) { const last = strums[strums.length - 1]; if (last && g.at - last.notes[last.notes.length - 1].at <= 0.03) last.notes.push(g); else strums.push({ at0: g.at, notes: [g] }); }
  const pcsOf = (ns) => new Set(ns.map((n) => Math.round(69 + 12 * Math.log2(n.f / 440)) % 12));
  const segs = [];
  for (const st of strums) {
    if (st.notes.length < 3) continue;
    const p = pcsOf(st.notes); const last = segs[segs.length - 1];
    if (last && [...p].every((x) => last.pcs.has(x))) continue;
    segs.push({ at0: st.at0, pcs: p });
  }
  let windows = 0, good = 0; const bad = [];
  segs.forEach((g, k) => {
    const a = g.at0 + 0.03, b = Math.min(g.at0 + 1.5, segs[k + 1] ? segs[k + 1].at0 : g.at0 + 1.5);
    if (b - a < 0.2) return;
    const seg = y.subarray(Math.round((a - t0) * sr), Math.round((b - t0) * sr)); if (seg.length < 0.2 * sr) return;
    const c = chroma(Array.from(seg), sr), tot = c.reduce((s, v) => s + v, 0);
    const pcs = g.pcs;
    const share = [...pcs].reduce((s, p) => s + c[p], 0) / tot;
    windows++; if (share > 0.6) good++; else if (bad.length < 4) bad.push({ at: +(g.at0 - t0).toFixed(2), notas: [...pcs].map((p) => PCN[p]).join(' '), share: +share.toFixed(2), top: c.map((v, i) => [PCN[i], v / tot]).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([n, v]) => `${n}:${v.toFixed(2)}`).join(' ') });
  });
  return { windows, good, peak: +peak.toFixed(3), rms: +Math.sqrt(e / len).toFixed(4), bad };
}

const take = (page) => page.evaluate(() => { const r = { rec: window.__rec, log: window.__trasteoGuitar }; window.__rec = []; window.__trasteoGuitar = []; return r; });

(async () => {
  const VIEWS = [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]];
  const errs = [];
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of VIEWS) for (const offline of [false, true]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(RECORDER);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${label}: ${m.text().slice(0, 160)}`); });
    await routes(page, SONGS);
    if (offline) await page.route(/guitar-steel\.(mp3|json)/, (r) => r.abort());
    const tag = `${label}${offline ? ' · sin muestras' : ''}`;

    // 1) Ritmos: rumba (flamenco) y universal (pop), 6 s de cada uno.
    await page.goto(`${ORIGIN}/Trasteo/v3/?vista=aprende-rhythms`, { waitUntil: 'load' }); await page.waitForTimeout(900);
    for (const [ci, id] of [[0, 'rumba'], [2, 'universal']]) {
      await page.locator('#lessons-body > div.flex button').nth(ci).click(); await page.waitForTimeout(150);
      await take(page);
      await page.locator(`#lessons-body > div:has(#rhy-grid-${id}) button`, { hasText: 'Escuchar' }).click();
      await page.waitForTimeout(6500);
      const { rec, log } = await take(page);
      const a = analyse(rec, log);
      const mode = [...new Set(log.map((l) => l.mode))].join();
      check(`${tag}: Ritmos «${id}» suena con ${offline ? 'la guitarra sintetizada' : 'las muestras grabadas'} (${mode})`, mode === (offline ? 'sintesis' : 'muestra'), mode);
      check(`${tag}: Ritmos «${id}»: en ${a.good}/${a.windows} tramos de acorde se oyen sus notas`, a.windows >= 2 && a.good === a.windows, a);
      check(`${tag}: Ritmos «${id}»: ni satura ni queda flojo (pico ${a.peak}, RMS ${a.rms})`, a.peak > 0.05 && a.peak < 0.99 && a.rms > 0.004, a);
    }
    // Cambiar de pestaña a mitad corta también el sonido que ya estaba programado.
    await page.locator('#lessons-body > div.flex button').nth(0).click(); await page.waitForTimeout(150);
    await page.locator('#lessons-body > div:has(#rhy-grid-rumba) button', { hasText: 'Escuchar' }).click(); await page.waitForTimeout(1500);
    await page.click('#learn-tab-theory'); await page.waitForTimeout(600); await take(page);
    await page.waitForTimeout(1500);
    const after = await take(page);
    const tailPeak = after.rec.reduce((m, r) => Math.max(m, ...r.d.map(Math.abs)), 0);
    check(`${tag}: cambiar de pestaña para el sonido (pico después: ${tailPeak.toFixed(4)})`, tailPeak < 0.003, tailPeak);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    // 2) «Cómo tocarla» de una canción #rumba: ritmo con sus acordes y arpegio.
    await page.evaluate(() => history.replaceState(null, '', location.pathname));
    await page.goto(`${ORIGIN}/Trasteo/v3/`, { waitUntil: 'load' }); await page.waitForTimeout(1000);
    await page.getByText('Canción Uno').first().click(); await page.waitForTimeout(500);
    const sug = page.locator('#song-suggest');
    if (await sug.locator('button[aria-expanded="false"]').count()) await sug.locator('button[aria-expanded]').first().click();
    await take(page);
    await sug.locator('button', { hasText: 'Escuchar' }).first().click(); await page.waitForTimeout(6000);
    let r = await take(page); let a = analyse(r.rec, r.log);
    check(`${tag}: «Cómo tocarla» ritmo con los acordes de la canción: ${a.good}/${a.windows} tramos de acorde con sus notas`, a.windows >= 2 && a.good === a.windows && r.log.every((l) => l.mode === (offline ? 'sintesis' : 'muestra')), a);
    await sug.locator('button', { hasText: /Parar|Escuchar/ }).first().click(); await page.waitForTimeout(400); await take(page);
    await sug.locator('button', { hasText: 'Escuchar' }).nth(1).click(); await page.waitForTimeout(3000);
    r = await take(page);
    const arpOk = r.log.length > 8 && r.rec.length > 4 && r.log.every((l) => l.mode === (offline ? 'sintesis' : 'muestra'));
    check(`${tag}: «Cómo tocarla» arpegio con la guitarra (${r.log.length} notas)`, arpOk, { n: r.log.length, rec: r.rec.length });
    if (!offline) {
      const fetches = await page.evaluate(() => window.__sampleFetches);
      check(`${tag}: las muestras se descargan una sola vez por visita (${fetches})`, fetches <= 1, fetches);
    }
    await ctx.close();
  }
  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 5));
  await b.close();
  for (const x of results) console.log(`${x.ok ? '✓' : '✗'} ${x.name}${x.ok ? '' : '\n    ' + JSON.stringify(x.extra).slice(0, 900)}`);
  console.log(`\n${results.filter((x) => x.ok).length}/${results.length} comprobaciones correctas`);
  process.exit(results.every((x) => x.ok) ? 0 : 1);
})();
