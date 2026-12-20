// Bloque 5 (parte 3) de la v3 frente a la app actual (escritorio e iPhone 13), con Supabase simulado:
//  · barra inferior, hoja de opciones y botones de la cabecera: lo que la v3 no tiene abre la app
//    actual en esa pantalla (?vista=…), y Ajustes abre los de la v3;
//  · compartir canción y setlist: el enlace lo importa la app actual;
//  · notas y etiquetas compartidas con la app actual; copiar igual que la actual; entrenador;
//  · denunciar: la misma fila en song_reports que envía la app actual.
// Uso: (cd app && npm run build) && OUT=/ruta/capturas node tools/qa/v3-nav.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const S = process.env.OUT || require('os').tmpdir();

const SONGS = [
  { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 13, slug: 's3', artist: 'Árbol', title: 'Zeta', url: 'u3', raw_content: '[Eb]Mi bemol [Cm]menor [Ab]la [Bb7]fin', submitted_by: null, submitted_by_id: null, hidden: false },
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const legacyBoot = async (page, q = '') => {
  await page.goto('http://app.local/Trasteo/' + q, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page) => { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1200); };
// Qué botones de la cabecera de la app actual se ven, deducido de sus clases (en las pruebas su Tailwind no carga).
const legacyHeaderTitles = (page, mobile) => page.evaluate((mobile) => {
  const MOBILE_HIDDEN = ['lessons-header-btn', 'tuner-header-btn', 'game-header-btn', 'header-more-btn', 'fav-filter-btn', 'profile-header-btn', 'auth-header-btn'];
  return [...document.querySelectorAll('#view-list header .shrink-0.ml-auto > button')].filter((b) => {
    const c = b.className.split(/\s+/);
    if (mobile) return !c.includes('hidden') && !MOBILE_HIDDEN.includes(b.id);
    return !c.includes('lg:hidden') && (!c.includes('hidden') || c.includes('lg:flex'));
  }).map((b) => b.title);
}, mobile);
const visible = (page, id) => page.evaluate((i) => { const el = document.getElementById(i); return !!el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none'; }, id);
const openV3Song = async (page, title) => { await page.getByText(title, { exact: true }).first().click(); await page.waitForTimeout(250); };
const expandControls = async (page) => {
  const mini = page.locator('#song-controls-mini button');
  if (await mini.isVisible().catch(() => false) && await mini.getAttribute('aria-expanded') === 'false') await mini.click();
};

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const mobile = label === 'mobile';
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 });
    // http://app.local no es un contexto seguro: se simula el portapapeles y se guarda lo copiado.
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; }, readText: async () => window.__clip } }); });
    const page = await ctx.newPage(); const errs = []; const reports = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await routes(page, SONGS);
    await page.route('**/rest/v1/song_reports*', (r) => { reports.push(JSON.parse(r.request().postData() || 'null')); r.fulfill({ status: 201, body: '' }); });
    await page.goto('http://app.local/Trasteo/'); await page.evaluate(() => localStorage.clear());

    // ---------- Navegación ----------
    await v3Boot(page);
    if (mobile) {
      check(`${label}: barra inferior visible con 7 botones`, await page.locator('#bottom-nav button').count() === 7 && await page.locator('#bottom-nav').isVisible());
      await page.locator('#bottom-nav [data-bn="favs"]').click(); await page.waitForTimeout(150);
      const favOn = await page.evaluate(() => ({ cls: document.querySelector('#bottom-nav [data-bn="favs"]').className, count: document.querySelectorAll('main > div[role=button]').length }));
      await page.locator('#bottom-nav [data-bn="songs"]').click(); await page.waitForTimeout(150);
      const allBack = await page.locator('main > div[role=button]').count();
      check(`${label}: «Favoritos» filtra (0 favoritas) y «Canciones» lo quita`, /bn-on/.test(favOn.cls) && /bn-fav-on/.test(favOn.cls) && favOn.count === 0 && allBack === 3, { favOn, allBack });
      await page.locator('#bottom-nav [data-bn="tools"]').click(); await page.waitForTimeout(300);
      const sheet = await page.evaluate(() => ({ title: document.getElementById('bn-sheet-title')?.textContent, n: document.querySelectorAll('#bn-sheet .bn-panel .space-y-0\\.5 > button').length, open: document.getElementById('bn-sheet')?.classList.contains('bn-open') }));
      check(`${label}: hoja «Útiles» con 5 herramientas`, sheet.title === 'Herramientas' && sheet.n === 5 && sheet.open, sheet);
      await page.screenshot({ path: `${S}/b5c-${label}-sheet-v3.png` });
      await page.locator('#bn-sheet button', { hasText: 'Afinador' }).click();
      await page.waitForURL(/\/Trasteo\/v3\/\?vista=afinador/); await page.waitForTimeout(300);
      check(`${label}: «Afinador» abre el afinador de la v3`, await visible(page, 'view-tuner'), page.url());
      await v3Boot(page);
      await page.locator('#bottom-nav [data-bn="me"]').click(); await page.waitForTimeout(300);
      await page.locator('#bn-sheet button', { hasText: 'Ajustes' }).click(); await page.waitForTimeout(250);
      check(`${label}: «Cuenta → Ajustes» abre los Ajustes de la v3`, page.url().includes('/v3/') && await page.locator('[role=dialog]').count() === 1);
      await page.keyboard.press('Escape');
      const hdrMobile = await page.evaluate(() => [...document.querySelectorAll('header .shrink-0.ml-auto > button')].filter((b) => b.offsetParent).map((b) => b.title));
      await legacyBoot(page);
      const legHdrMobile = await legacyHeaderTitles(page, true);
      check(`${label}: cabecera del móvil con los mismos botones visibles que la actual`, JSON.stringify(hdrMobile) === JSON.stringify(legHdrMobile), { hdrMobile, legHdrMobile });
      await legacyBoot(page, '?vista=perfil');
      check(`${label}: ?vista=perfil abre el perfil de la app actual y limpia la dirección`, await visible(page, 'profile-modal') && !page.url().includes('vista='), page.url());
    } else {
      const hdr = await page.evaluate(() => [...document.querySelectorAll('header .shrink-0.ml-auto > button')].filter((b) => b.offsetParent).map((b) => b.title));
      await legacyBoot(page);
      const legHdr = await legacyHeaderTitles(page, false);
      check(`${label}: mismos botones de cabecera que la app actual`, JSON.stringify(hdr) === JSON.stringify(legHdr), { hdr, legHdr });
      check(`${label}: sin barra inferior en escritorio`, !(await page.evaluate(() => !!document.querySelector('#bottom-nav')?.offsetParent)));
      await v3Boot(page);
      await page.locator('#chord-dict-header-btn').click(); await page.waitForTimeout(300);
      check(`${label}: «Diccionario» abre el de la v3 (bloque 7)`, page.url().includes('/v3/') && await page.locator('#chord-explorer-modal #explorer-chord-title').isVisible(), page.url());
      await v3Boot(page);
      await page.getByRole('button', { name: 'Aprende teoría' }).click();
      await page.waitForURL(/\?vista=aprende/); await page.waitForTimeout(300);
      check(`${label}: «Aprende» abre el de la v3 (bloque 8)`, page.url().includes('/v3/?vista=aprende-path') && await visible(page, 'lessons-modal'), page.url());
    }

    // ---------- Canción: compartir, notas, etiquetas, copiar, entrenador, denunciar ----------
    await v3Boot(page);
    await openV3Song(page, 'Zeta');
    check(`${label}: barra inferior oculta? (solo en pantalla completa y Modo Bolo)`, mobile ? await page.locator('#bottom-nav').isVisible() : true);
    await page.getByRole('button', { name: 'Compartir', exact: true }).click(); await page.waitForTimeout(150);
    const shareUrl = await page.inputValue('#share-link-input');
    await page.keyboard.press('Escape');
    await expandControls(page);
    await page.getByRole('button', { name: 'Subir medio tono' }).click(); await page.getByRole('button', { name: 'Subir medio tono' }).click();
    await page.getByRole('button', { name: 'Copiar', exact: true }).click(); await page.waitForTimeout(150);
    const v3Copy = await page.evaluate(() => navigator.clipboard.readText());
    await page.getByRole('button', { name: 'Notas', exact: true }).click();
    await page.fill('#song-notes-input', 'Rasgueo ab-ar ñ');
    await page.getByRole('button', { name: 'Más', exact: true }).click();
    await page.getByLabel('Nueva etiqueta').fill('##Bolo'); await page.getByRole('button', { name: 'Añadir etiqueta' }).click(); await page.waitForTimeout(100);
    const tagsShown = await page.evaluate(() => [...document.querySelectorAll('#song-extra-panels span.rounded-full > span')].map((s) => s.textContent));
    await page.getByRole('button', { name: 'Entrenador', exact: true }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click(); await page.waitForTimeout(100);
    const trainer = await page.evaluate(() => document.querySelector('#song-extra-panels [aria-live=polite]')?.textContent);
    if (label === 'desktop') await page.screenshot({ path: `${S}/b5c-${label}-song-panels-v3.png` });
    check(`${label}: etiqueta «Bolo» añadida y entrenador en el primer acorde (F con +2)`, JSON.stringify(tagsShown) === '["#Bolo"]' && trainer === 'F', { tagsShown, trainer });
    await page.locator('button', { hasText: 'Denunciar' }).click();
    await page.getByLabel('Acordes o letra muy incorrectos').check();
    await page.getByLabel('Detalles (opcional)').fill('prueba QA');
    await page.getByRole('button', { name: 'Enviar denuncia' }).click(); await page.waitForTimeout(400);
    const v3Report = reports.pop();
    check(`${label}: la denuncia se envía y se cierra la ventana`, v3Report && !(await page.locator('[role=dialog]').count()), v3Report);

    // La app actual: copiar, notas, etiquetas y denuncia
    await legacyBoot(page);
    const leg = await page.evaluate(async () => {
      openSong(13); transpose(1); transpose(1);
      await copyFormattedSong(); const copied = window.__clip;
      const s = songs.find((x) => x.id === 13);
      toggleNotesPanel();
      return { copied, note: document.getElementById('song-notes-input').value, tags: s.tags, filterBar: document.getElementById('tag-filter-bar')?.textContent || '' };
    });
    check(`${label}: «Copiar» da el mismo texto que la app actual`, leg.copied === v3Copy, { leg: leg.copied, v3: v3Copy });
    check(`${label}: la app actual ve la nota escrita en la v3`, leg.note === 'Rasgueo ab-ar ñ', leg.note);
    check(`${label}: la app actual ve la etiqueta añadida en la v3`, JSON.stringify(leg.tags) === '["Bolo"]', leg);
    await page.evaluate(() => { openReportModal(); document.querySelector('input[name=report-reason][value=wrong]').checked = true; document.getElementById('report-details').value = 'prueba QA'; });
    await page.evaluate(() => submitReport()); await page.waitForTimeout(400);
    const legReport = reports.pop();
    const norm = (r) => r && JSON.stringify({ ...r, reporter_key: typeof r.reporter_key });
    check(`${label}: la denuncia de la v3 es la misma fila que la de la app actual`, norm(legReport) === norm(v3Report) && legReport.reporter_key === v3Report.reporter_key, { legReport, v3Report });

    // Enlace compartido desde la v3: lo importa la app actual
    await page.goto(shareUrl, { waitUntil: 'load' }); await page.waitForTimeout(2500);
    const imported = await page.evaluate(() => ({ url: location.href, song: document.querySelector('#view-song:not(.hidden) #song-title')?.textContent }));
    check(`${label}: el enlace compartido desde la v3 abre «Zeta» en la app actual`, shareUrl.startsWith('http://app.local/Trasteo/?trasteo_share=') && imported.song === 'Zeta', { shareUrl: shareUrl.slice(0, 80), imported });

    // Modo Bolo: la barra inferior se oculta
    if (mobile) {
      await v3Boot(page);
      await page.getByRole('button', { name: /setlists/i }).first().click();
      await page.getByLabel('Nuevo setlist (ej. Ensayo)...').fill('B'); await page.getByRole('button', { name: 'Crear', exact: true }).click(); await page.waitForTimeout(150);
      await page.getByRole('button', { name: /Todas|All/ }).first().click();
      await page.locator('main > div[role=button]', { hasText: 'Zeta' }).getByRole('button', { name: /setlist/i }).first().click();
      await page.locator('[role=dialog] button', { hasText: /^B$/ }).click(); await page.waitForTimeout(500);
      await page.getByRole('button', { name: /setlists/i }).first().click(); await page.waitForTimeout(150);
      await page.getByRole('button', { name: 'Compartir', exact: true }).click(); await page.waitForTimeout(150);
      const slUrl = await page.inputValue('#share-link-input'); await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Empezar bolo/i }).click(); await page.waitForTimeout(300);
      check(`${label}: barra inferior oculta en Modo Bolo`, !(await page.locator('#bottom-nav').isVisible()));
      await page.goto(slUrl, { waitUntil: 'load' }); await page.waitForTimeout(2500);
      const legSl = await page.evaluate(() => setlists.map((s) => s.name));
      check(`${label}: el setlist compartido desde la v3 lo importa la app actual`, legSl.includes('B'), legSl);
    }

    check(`${label}: sin errores de JavaScript`, !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + JSON.stringify(r.extra).slice(0, 1500)}`);
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
