// Bloque 9 (1ª parte): «¿Qué puedo tocar?» y «Mi tono» de la v3 frente a la app actual (escritorio e iPhone 13).
//  · ¿Qué puedo tocar?: en cada paso (estado inicial, «Los sé todos», quitar un acorde, «Simplificar», «Ya lo sé»)
//    se hace la acción en la v3 y se abre la app actual con lo guardado: el texto de la ventana debe ser igual
//    y la app actual debe leer los mismos acordes. Abrir una canción desde la lista.
//  · Mi tono: con la misma tesitura guardada, misma recomendación (tono, semitonos y cejilla) en las dos apps, y
//    «Aplicar a la canción» deja la canción en el mismo tono y cejilla. Con un micrófono simulado que desliza la
//    voz de grave a agudo, las dos apps miden y guardan una tesitura; con una nota fija, las dos dan el mismo aviso.
// Uso: (cd app && npm run build) && node tools/qa/v3-playable.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes, extractSong } = require('./lib');
const legacyContent = async (p) => ({ text: await p.evaluate(extractSong), ...(await p.evaluate(() => ({ key: document.getElementById('transpose-label').textContent, capo: document.getElementById('capo-label').textContent }))) });
const v3Content = async (p) => ({ text: await p.evaluate(extractSong), ...(await p.evaluate(() => ({ key: [...document.querySelectorAll('[aria-live=polite]')].find((e) => e.closest('.ctl-row'))?.textContent, capo: document.querySelector('[aria-label="Subir cejilla"]').previousElementSibling.textContent }))) });

const SONGS = [
  { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal\n[C]Bien y [G]tú', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 12, slug: 's2', artist: 'Prueba', title: 'Bajo la Luna', url: 'u2', raw_content: '[Bm]Luna [G]llena\n[D]Noche [A]clara', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 13, slug: 's3', artist: 'Otro', title: 'Zeta', url: 'u3', raw_content: '[E]Uno [A]dos [B7]tres', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 14, slug: 's4', artist: 'Otro', title: 'Cejilla', url: 'u4', raw_content: '[F#m]Alto [D]bajo [E]medio [A]fin', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 15, slug: 's5', artist: 'Otro', title: 'Séptimas', url: 'u5', raw_content: '[Cmaj7]Ay [Dm7]oh [G7]eh [Em]uh', submitted_by: null, submitted_by_id: null, hidden: false },
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-voice-'));
const BASE = 'https://app.local/Trasteo/';

// WAV de 8 s a 48 kHz: voz con armónicos; `f(t)` da la frecuencia en cada instante.
function wav(name, f) {
  const sr = 48000, n = sr * 8, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    ph += 2 * Math.PI * f(i / sr) / sr;
    const v = 0.4 * Math.sin(ph) + 0.2 * Math.sin(2 * ph + 0.4) + 0.08 * Math.sin(3 * ph + 1.3);
    buf.writeInt16LE(Math.round(v * 32767 * 0.8), 44 + i * 2);
  }
  const file = path.join(DIR, name + '.wav'); fs.writeFileSync(file, buf); return file;
}
// Desliza de 130 Hz (Do3) a 523 Hz (Do5) y vuelve, cada 4 s.
const SWEEP = wav('sweep', (t) => { const x = (t % 4) / 4; const y = x < 0.5 ? x * 2 : 2 - x * 2; return 130.8 * Math.pow(4, y); });
const FIXED = wav('fixed', () => 220);

async function launch(file) {
  return chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}`, '--autoplay-policy=no-user-gesture-required'] });
}
async function newPage(b, opts, errs) {
  const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await routes(page, SONGS);
  return { ctx, page };
}
const clean = (s) => s.replace(/\s+/g, ' ').trim();
const flat = (s) => s.replace(/\s+/g, '');
// Página vacía del mismo origen para preparar el almacenamiento sin que ninguna app lo reescriba al salir.
const BLANK = BASE + 'vacio-para-pruebas';
async function legacy(page) {
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(1800);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
}
async function v3(page, q = '') { await page.goto(BASE + 'v3/' + q, { waitUntil: 'load' }); await page.waitForTimeout(1300); }
const known = (page) => page.evaluate(() => JSON.stringify([...(JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}').knownChords || ['C', 'G', 'D', 'Em', 'Am'])].sort()));

(async () => {
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    // ---------- ¿Qué puedo tocar? ----------
    {
      const b = await launch(FIXED); const errs = []; const { ctx, page } = await newPage(b, opts, errs);
      await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
      const STEPS = [
        ['inicial', null],
        ['Los sé todos (grupo 1)', async () => page.locator('#playable-body button', { hasText: 'Los sé todos' }).first().click()],
        ['quitar un acorde', async () => page.locator('#playable-body button[aria-pressed="true"]').nth(1).click()],
        ['Simplificar', async () => page.locator('#playable-body input[type=checkbox]').click()],
        ['Ya lo sé', async () => page.locator('#playable-body button', { hasText: 'Ya lo sé' }).first().click()],
        ['Los sé todos (grupo 2)', async () => page.locator('#playable-body button', { hasText: 'Los sé todos' }).first().click()],
      ];
      for (const [name, act] of STEPS) {
        await v3(page, '?vista=tocar');
        const opened = await page.locator('#playable-modal').count();
        if (act) { await act(); await page.waitForTimeout(150); }
        const v3Text = flat(await page.locator('#playable-body').textContent());
        const v3Known = await known(page);
        await legacy(page);
        await page.evaluate(() => openPlayable()); await page.waitForTimeout(150);
        const legText = flat(await page.locator('#playable-body').textContent());
        const legKnown = await page.evaluate(() => JSON.stringify([...(myScores.knownChords || [])].sort()));
        check(`${label}: ?vista=tocar abre la ventana (${name})`, opened === 1);
        check(`${label}: mismo texto que la app actual (${name})`, v3Text === legText, `\n  app actual: ${legText}\n  v3:         ${v3Text}`);
        check(`${label}: la app actual lee los mismos acordes (${name})`, v3Known === legKnown, `${legKnown} / ${v3Known}`);
      }
      // Desde la barra de la lista y abrir una canción
      await v3(page);
      await page.locator('#discover-bar button').first().click(); await page.waitForTimeout(250);
      check(`${label}: el botón de la lista abre la ventana`, await page.locator('#playable-modal').isVisible());
      const first = page.locator('#playable-body button:has(.fa-music)').first();
      const title = clean(await first.innerText()).split(' ')[0];
      await first.click(); await page.waitForTimeout(300);
      check(`${label}: abre la canción y cierra la ventana`, (await page.locator('#playable-modal').count()) === 0 && (await page.locator('#song-content').count()) === 1, title);
      await page.goBack(); await page.waitForTimeout(250);
      await page.locator('#discover-bar button').first().click(); await page.waitForTimeout(200);
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      check(`${label}: Escape cierra`, (await page.locator('#playable-modal').count()) === 0);
      check(`${label}: ¿Qué puedo tocar? sin errores de JavaScript`, errs.length === 0, errs.join(' | '));
      await ctx.close(); await b.close();
    }

    // ---------- Mi tono: recomendación con tesitura guardada ----------
    {
      const b = await launch(FIXED); const errs = []; const { ctx, page } = await newPage(b, opts, errs);
      for (const [vrLow, vrHigh] of [[48, 67], [55, 74], [43, 60], [60, 79]]) {
        for (const [id, title] of [[11, 'Canción Uno'], [12, 'Bajo la Luna'], [14, 'Cejilla']]) {
          await page.goto(BLANK); await page.evaluate(([lo, hi]) => { localStorage.clear(); localStorage.setItem('trasteo_scores_v1', JSON.stringify({ voiceRange: { low: lo, high: hi, at: '2026-12-21' } })); }, [vrLow, vrHigh]);
          await legacy(page);
          await page.evaluate((i) => { openSong(i); openVoiceRange(); }, id); await page.waitForTimeout(150);
          const legBody = flat(await page.locator('#voice-range-body').textContent());
          await page.evaluate(() => applyVoiceKey()); await page.waitForTimeout(150);
          const legApplied = await page.evaluate(() => ({ t: currentTranspose, capo: currentCapo }));
          await v3(page);
          await page.locator('main > div[role=button]', { hasText: title }).first().click(); await page.waitForTimeout(250);
          const mini = page.locator('#song-controls-mini button');
          if (await mini.isVisible() && (await mini.getAttribute('aria-expanded')) === 'false') await mini.click();
          await page.locator('button', { hasText: 'Mi tono' }).first().click(); await page.waitForTimeout(200);
          const v3Body = flat(await page.locator('#voice-range-body').textContent());
          check(`${label}: Mi tono ${title} ${vrLow}-${vrHigh}: misma recomendación`, v3Body === legBody, `\n  app actual: ${legBody}\n  v3:         ${v3Body}`);
          const apply = page.locator('#voice-range-body button', { hasText: 'Aplicar a la canción' });
          if (!(await apply.count())) { check(`${label}: Mi tono ${title} ${vrLow}-${vrHigh}: botón «Aplicar»`, false, v3Body); continue; }
          await apply.click(); await page.waitForTimeout(200);
          const vc = await v3Content(page);
          await legacy(page);
          await page.evaluate(([i, t, c]) => { openSong(i); currentTranspose = t; currentCapo = c; renderSongView(); }, [id, legApplied.t, legApplied.capo]);
          const lc = await legacyContent(page);
          check(`${label}: Mi tono ${title} ${vrLow}-${vrHigh}: «Aplicar» deja la canción igual (tono ${lc.key}, cejilla ${lc.capo})`,
            clean(vc.text) === clean(lc.text) && vc.key === lc.key && vc.capo === lc.capo, `${lc.key}/${lc.capo} · ${vc.key}/${vc.capo}`);
        }
      }
      check(`${label}: Mi tono (recomendación) sin errores de JavaScript`, errs.length === 0, errs.join(' | '));
      await ctx.close(); await b.close();
    }

    // ---------- Mi tono: medir con micrófono simulado ----------
    for (const [file, kind] of [[SWEEP, 'barrido'], [FIXED, 'nota fija']]) {
      const b = await launch(file); const errs = []; const { ctx, page } = await newPage(b, opts, errs);
      await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
      await legacy(page);
      await page.evaluate(() => { openSong(11); openVoiceRange(); });
      await page.click('#voice-range-btn'); await page.waitForTimeout(1500);
      const legHear = await page.locator('#voice-range-status').innerText();
      await page.waitForTimeout(7500);
      const legStatus = clean(await page.locator('#voice-range-status').innerText());
      const legVr = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}').voiceRange || null);
      await page.goto(BLANK); await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'); delete s.voiceRange; localStorage.setItem('trasteo_scores_v1', JSON.stringify(s)); });
      await v3(page);
      await page.locator('main > div[role=button]', { hasText: 'Canción Uno' }).first().click(); await page.waitForTimeout(250);
      const mini = page.locator('#song-controls-mini button');
      if (await mini.isVisible() && (await mini.getAttribute('aria-expanded')) === 'false') await mini.click();
      await page.locator('button', { hasText: 'Mi tono' }).first().click(); await page.waitForTimeout(200);
      await page.click('#voice-range-btn'); await page.waitForTimeout(1500);
      const v3Hear = await page.locator('#voice-range-status').innerText();
      await page.waitForTimeout(7500);
      const v3Status = clean(await page.locator('#voice-range-status').innerText());
      const v3Vr = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}').voiceRange || null);
      check(`${label}: micro (${kind}): las dos muestran «Oigo: …» mientras mide`, /^Oigo: /.test(legHear) && /^Oigo: /.test(v3Hear), `${legHear} / ${v3Hear}`);
      check(`${label}: micro (${kind}): mismo resultado`, legStatus === v3Status, `${legStatus} / ${v3Status}`);
      if (kind === 'barrido') {
        const near = (a, b2) => a && b2 && Math.abs(a.low - b2.low) <= 1 && Math.abs(a.high - b2.high) <= 1;
        check(`${label}: micro (barrido): tesitura guardada parecida a la de la app actual (±1 semitono)`, near(legVr, v3Vr), `${JSON.stringify(legVr)} / ${JSON.stringify(v3Vr)}`);
        check(`${label}: micro (barrido): tesitura Do3–Do5 aprox.`, v3Vr && Math.abs(v3Vr.low - 48) <= 3 && Math.abs(v3Vr.high - 72) <= 3, JSON.stringify(v3Vr));
      } else {
        check(`${label}: micro (nota fija): ninguna guarda tesitura`, !legVr && !v3Vr, `${JSON.stringify(legVr)} / ${JSON.stringify(v3Vr)}`);
      }
      check(`${label}: micro (${kind}) sin errores de JavaScript`, errs.length === 0, errs.join(' | '));
      await ctx.close(); await b.close();
    }
  }
  for (const r of results) console.log(r.ok ? '✓' : '✗', r.name, r.ok ? '' : r.extra || '');
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);
})();
