// Bloque 5 (parte 2) de la v3 frente a la app actual (escritorio e iPhone 13), con Supabase simulado:
//  · diagramas de la tira de acordes y de la ventana de acorde: SVG idéntico;
//  · setlists creadas en la v3 que la app actual lee igual (nombre, canciones, tono por canción), y al revés;
//  · abrir desde setlist con su tono: el mismo texto que la app actual;
//  · Modo Bolo: pantalla completa, posición, siguiente/anterior (botones y teclado), salir al setlist;
//  · auto-scroll y su velocidad (guardada en trasteo_prefs_v1).
// Uso: (cd app && npm run build) && OUT=/ruta/capturas node tools/qa/v3-setlists.js
const { chromium, devices } = require('playwright');
const { routes, extractSong } = require('./lib');
const S = process.env.OUT || require('os').tmpdir();

const SONGS = [
  { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba\n\n[Dm]La la [E7]la\n[F#m]sost [Bb]bem', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 12, slug: 's2', artist: 'Otra', title: 'Bajo la Luna', url: 'u2', raw_content: 'Bm        G\nTexto con acordes encima\nF#m  D/F#\nsegunda línea', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 13, slug: 's3', artist: 'Árbol', title: 'Zeta', url: 'u3', raw_content: '[Eb]Mi bemol [Cm]menor [Ab]la [Bb7]fin', submitted_by: null, submitted_by_id: null, hidden: false },
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const stripSvgs = () => [...document.querySelectorAll('#chord-strip svg')].map((s) => s.outerHTML);
const legacyBoot = async (page) => {
  await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page) => { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1200); };
const expandControls = async (page) => {
  const mini = page.locator('#song-controls-mini button');
  if (await mini.count() && await mini.first().getAttribute('aria-expanded') === 'false') await mini.first().click();
};

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await routes(page, SONGS);
    await page.goto('http://app.local/Trasteo/'); await page.evaluate(() => localStorage.clear());

    // ---------- Diagramas: tira y ventana de acorde ----------
    await legacyBoot(page);
    await page.evaluate(() => openSong(11)); await page.waitForTimeout(200);
    const legStrip = await page.evaluate(stripSvgs);
    await page.evaluate(() => openChordModal('F#m')); await page.waitForTimeout(150);
    const legModal = await page.evaluate(() => ({ name: document.getElementById('modal-chord-name').textContent, sub: document.getElementById('modal-chord-sub').textContent, svg: document.querySelector('#modal-chord-diagram svg')?.outerHTML }));
    await v3Boot(page);
    await page.getByText('Canción Uno').first().click(); await page.waitForTimeout(250);
    const v3Strip = await page.evaluate(stripSvgs);
    check(`${label}: tira de diagramas idéntica (${legStrip.length} acordes)`, legStrip.length > 0 && JSON.stringify(legStrip) === JSON.stringify(v3Strip), { leg: legStrip.length, v3: v3Strip.length });
    await page.locator('.chord-token[data-ch="F#m"]').first().click(); await page.waitForTimeout(200);
    const v3Modal = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && { name: d.querySelector('h3')?.textContent, sub: d.querySelector('h3 + p')?.textContent, svg: d.querySelector('svg')?.outerHTML }; });
    check(`${label}: ventana de acorde F#m idéntica`, v3Modal && v3Modal.name === legModal.name && v3Modal.sub === legModal.sub && v3Modal.svg === legModal.svg, { legModal: { ...legModal, svg: legModal.svg?.length }, v3Modal: v3Modal && { ...v3Modal, svg: v3Modal.svg?.length } });
    if (label === 'desktop') await page.screenshot({ path: `${S}/b5b-${label}-chordmodal-v3.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    check(`${label}: la ventana de acorde se cierra con Escape`, !(await page.locator('[role=dialog]').count()));

    // ---------- Setlist creada en la v3 ----------
    await page.getByRole('button', { name: 'Añadir a setlist' }).click();
    await page.getByLabel('Nuevo setlist...').fill('Bolo QA');
    await page.getByRole('button', { name: 'Crear', exact: true }).click(); await page.waitForTimeout(500);
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    await page.goBack(); await page.waitForTimeout(200);
    await page.getByText('Zeta').first().click(); await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Añadir a setlist' }).click();
    await page.locator('[role=dialog] button', { hasText: 'Bolo QA' }).click(); await page.waitForTimeout(500);
    await page.goBack(); await page.waitForTimeout(200);
    await page.getByRole('button', { name: /setlists/i }).first().click(); await page.waitForTimeout(200);
    await page.locator('button', { hasText: 'Bolo QA (2)' }).click(); await page.waitForTimeout(150);
    const zetaRow = page.locator('div.rounded-xl', { has: page.locator('button', { hasText: 'Zeta' }) });
    await zetaRow.getByRole('button', { name: 'Subir tono en este setlist' }).click();
    await zetaRow.getByRole('button', { name: 'Subir tono en este setlist' }).click(); await page.waitForTimeout(150);
    if (label === 'desktop') await page.screenshot({ path: `${S}/b5b-${label}-setlists-v3.png` });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_setlists_v1')));
    check(`${label}: setlist guardada en el formato de la app actual`, stored.length === 1 && stored[0].name === 'Bolo QA' && JSON.stringify(stored[0].songIds) === '[11,13]' && stored[0].songMeta?.['13']?.transpose === 2 && /^sl-\d+$/.test(stored[0].id), stored);

    // Abrir desde la setlist con su tono, y comparar con la app actual
    await page.locator('button', { hasText: 'Zeta' }).click(); await page.waitForTimeout(250);
    const v3Zeta = await page.evaluate(extractSong);
    await page.goBack(); await page.waitForTimeout(200);

    // ---------- Modo Bolo en la v3 ----------
    await page.getByRole('button', { name: /Empezar bolo/i }).click(); await page.waitForTimeout(300);
    const gig1 = await page.evaluate(() => ({ fs: document.body.classList.contains('fullscreen-active'), headerHidden: getComputedStyle(document.querySelector('#view-song > header')).display === 'none', text: document.body.innerText.match(/(\d+) \/ (\d+)/)?.[0], title: document.querySelector('#view-song h2')?.textContent }));
    check(`${label}: Modo Bolo empieza en pantalla completa en la canción 1 / 2`, gig1.fs && gig1.headerHidden && gig1.text === '1 / 2', gig1);
    if (label === 'mobile') await page.screenshot({ path: `${S}/b5b-${label}-gig-v3.png` });
    await page.getByRole('button', { name: /Sig\./ }).click(); await page.waitForTimeout(250);
    const v3GigZeta = await page.evaluate(() => ({ text: document.body.innerText.match(/(\d+) \/ (\d+)/)?.[0] }));
    const v3GigZetaSong = await page.evaluate(extractSong);
    check(`${label}: «Sig.» pasa a 2 / 2 con el tono de la setlist`, v3GigZeta.text === '2 / 2' && v3GigZetaSong === v3Zeta, v3GigZeta);
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(250);
    check(`${label}: manos libres (flecha izquierda) vuelve a 1 / 2`, (await page.evaluate(() => document.body.innerText.match(/(\d+) \/ (\d+)/)?.[0])) === '1 / 2');
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    const afterEsc = await page.evaluate(() => document.body.classList.contains('fullscreen-active'));
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
    const afterStep = await page.evaluate(() => ({ fs: document.body.classList.contains('fullscreen-active'), pos: document.body.innerText.match(/(\d+) \/ (\d+)/)?.[0] }));
    check(`${label}: Escape sale de pantalla completa y sigue fuera al pasar de canción`, !afterEsc && !afterStep.fs && afterStep.pos === '2 / 2', { afterEsc, afterStep });
    await page.getByRole('button', { name: 'Salir', exact: true }).first().click(); await page.waitForTimeout(250);
    const exited = await page.evaluate(() => ({ list: !document.getElementById('view-song'), fs: document.body.classList.contains('fullscreen-active'), setlistsTab: !!document.querySelector('[aria-label="Nuevo setlist (ej. Ensayo)..."]') }));
    check(`${label}: «Salir» del bolo vuelve a la pestaña de setlists`, exited.list && !exited.fs && exited.setlistsTab, exited);

    // ---------- La app actual lee la setlist de la v3 ----------
    await legacyBoot(page);
    const legRead = await page.evaluate(() => ({ n: setlists.length, name: setlists[0]?.name, ids: setlists[0]?.songIds, meta: setlists[0]?.songMeta }));
    check(`${label}: la app actual lee la setlist de la v3`, legRead.n === 1 && legRead.name === 'Bolo QA' && JSON.stringify(legRead.ids) === '[11,13]' && legRead.meta?.['13']?.transpose === 2, legRead);
    const legZeta = await page.evaluate((ex) => { const slId = setlists[0].id; openSongFromSetlist(slId, 13); return eval('(' + ex + ')')(); }, extractSong.toString());
    check(`${label}: abrir «Zeta» desde la setlist da el mismo texto que la app actual (+2)`, legZeta === v3Zeta, { legZeta, v3Zeta });
    await page.evaluate(() => goBackToList());
    // Y al revés: una setlist creada en la app actual aparece en la v3
    await page.evaluate(() => { setlists.push({ id: 'sl-1', name: 'Desde la actual', songIds: [12], songMeta: {} }); saveSetlists(); });
    await v3Boot(page);
    await page.getByRole('button', { name: /setlists/i }).first().click(); await page.waitForTimeout(200);
    check(`${label}: la v3 lee una setlist creada en la app actual`, await page.locator('button', { hasText: 'Desde la actual (1)' }).count() === 1);

    // ---------- Auto-scroll ----------
    await page.getByRole('button', { name: /Todas|All/ }).first().click().catch(() => {});
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}'); p.scrollSpeedMultiplier = 1; localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); });
    await v3Boot(page);
    await page.getByText('Canción de prueba').first().click(); await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Aumentar velocidad scroll' }).click();
    await page.getByRole('button', { name: 'Aumentar velocidad scroll' }).click();
    const speed = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_prefs_v1')).scrollSpeedMultiplier);
    const y0 = await page.evaluate(() => window.scrollY);
    await page.getByRole('button', { name: 'Auto-Scroll' }).click(); await page.waitForTimeout(1200);
    const y1 = await page.evaluate(() => window.scrollY);
    await page.getByRole('button', { name: 'Auto-Scroll' }).click(); await page.waitForTimeout(300);
    const y2 = await page.evaluate(() => window.scrollY); await page.waitForTimeout(400);
    const y3 = await page.evaluate(() => window.scrollY);
    check(`${label}: auto-scroll avanza, se pausa y guarda la velocidad 1.5x`, speed === 1.5 && y1 > y0 + 10 && y3 === y2, { speed, y0, y1, y2, y3 });

    check(`${label}: sin errores de JavaScript`, !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + JSON.stringify(r.extra).slice(0, 1500)}`);
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
