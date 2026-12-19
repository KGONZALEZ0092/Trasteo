// Ajustes de la v3 frente a la app actual: mismas medidas y colores del modal (claro y oscuro, escritorio y
// iPhone 13) y paso de preferencias en los dos sentidos por trasteo_prefs_v1.
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const S = process.env.OUT || require('os').tmpdir(); // capturas
const TW_CSS = process.env.LEGACY_TW_CSS; // CSS de Tailwind generado para index.html (ver README)
const ROOT = path.resolve(__dirname, '../..');
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
const TW = fs.readFileSync(TW_CSS, 'utf8');
const FA = path.dirname(require.resolve('@fortawesome/fontawesome-free/package.json'));
const type = (f) => f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
async function routes(page) {
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'app.local') {
      let f;
      if (u.pathname.startsWith('/Trasteo/v3/')) { const rel = u.pathname.slice('/Trasteo/v3/'.length) || 'index.html'; f = path.join(ROOT, 'app/dist', rel); }
      else if (u.pathname.startsWith('/Trasteo/')) { const rel = u.pathname.slice('/Trasteo/'.length) || 'index.html'; f = path.join(ROOT, rel); }
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ body: fs.readFileSync(f), contentType: type(f) });
      return route.fulfill({ status: 404, body: '' });
    }
    if (u.hostname === 'cdnjs.cloudflare.com' && u.pathname.includes('font-awesome')) {
      const rel = u.pathname.split('/6.4.0/')[1]; const f = path.join(FA, rel);
      if (fs.existsSync(f)) return route.fulfill({ body: fs.readFileSync(f), contentType: type(f) });
    }
    if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('supabase-js')) return route.fulfill({ body: SUPA, contentType: 'text/javascript' });
    if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ contentType: 'text/javascript', body: `window.tailwind={config:{}};(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(TW)};document.head.prepend(s);})();` });
    if (u.hostname.endsWith('supabase.co')) {
      if (u.pathname.startsWith('/rest/v1/')) return route.fulfill({ body: '[]', contentType: 'application/json' });
      return route.fulfill({ status: 401, body: '{}', contentType: 'application/json' });
    }
    return route.fulfill({ status: 503, body: '' });
  });
}
const panelSel = { legacy: '#settings-modal > div', v3: '[role=dialog]' };
async function measure(page, which) {
  return page.evaluate((sel) => {
    const p = document.querySelector(sel); const cs = getComputedStyle(p); const r = p.getBoundingClientRect();
    const sw = [...p.querySelectorAll('[role=switch]')][0]; const scs = getComputedStyle(sw);
    const sel1 = p.querySelector('select'); const s1 = getComputedStyle(sel1);
    const swatch = p.querySelector('.accent-swatch[aria-checked=true]'); const w = swatch && getComputedStyle(swatch);
    return { panel: { w: Math.round(r.width), bg: cs.backgroundColor, radius: cs.borderRadius, pad: cs.padding, border: cs.borderColor },
      switch: { w: scs.width, h: scs.height, bg: scs.backgroundColor }, select: { h: Math.round(sel1.getBoundingClientRect().height), font: s1.fontSize, border: s1.borderColor },
      swatch: w && { border: w.borderColor, bg: w.backgroundColor }, title: p.querySelector('h3').textContent.trim(), body: getComputedStyle(document.body).backgroundColor, dark: document.body.classList.contains('dark-mode'),
      accent: document.documentElement.getAttribute('data-accent'), rootFont: getComputedStyle(document.documentElement).fontSize, dir: document.documentElement.dir };
  }, panelSel[which]);
}
async function openLegacy(page) { await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2500); await page.evaluate(() => { document.getElementById('intro-overlay')?.remove(); openSettingsModal(); }); await page.waitForTimeout(400); }
async function openV3(page) { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(800); // Como en la app actual: en escritorio, el engranaje de la cabecera; en el móvil, «Cuenta → Ajustes» de la barra inferior.
  if (await page.locator('#settings-header-btn').isVisible()) await page.click('#settings-header-btn');
  else { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.click('#bn-sheet .bn-panel > div:last-child > button:last-child'); }
  await page.waitForTimeout(400); }
(async () => {
  const b = await chromium.launch(); const results = {};
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await routes(page);
    for (const theme of ['light', 'dark']) {
      await page.goto('http://app.local/Trasteo/v3/'); await page.evaluate((d) => localStorage.setItem('trasteo_prefs_v1', JSON.stringify({ darkMode: d })), theme === 'dark');
      await openLegacy(page); const L = await measure(page, 'legacy'); await page.screenshot({ path: `${S}/cmp-${label}-${theme}-legacy.png` });
      await openV3(page); const V = await measure(page, 'v3'); await page.screenshot({ path: `${S}/cmp-${label}-${theme}-v3.png` });
      const diffs = []; const walk = (a, c, k = '') => { for (const key of Object.keys(a)) { const x = a[key], y = c?.[key]; if (x && typeof x === 'object') walk(x, y, k + key + '.'); else if (x !== y) diffs.push(`${k}${key}: legacy=${x} v3=${y}`); } };
      walk(L, V); results[`${label}-${theme}`] = diffs.length ? diffs : 'idénticos';
    }
    // Compatibilidad: cambios en la v3 → la app actual los lee
    await page.goto('http://app.local/Trasteo/v3/'); await page.evaluate(() => localStorage.setItem('trasteo_prefs_v1', JSON.stringify({ customFlag: 'keep', scrollSpeedMultiplier: 1.5 })));
    await openV3(page);
    const dlg = page.locator('[role=dialog]');
    await dlg.locator('#ui-lang-select').selectOption('en'); await page.waitForTimeout(500);
    const toastLang = await page.locator('[role=status]').textContent().catch(() => null);
    await dlg.locator('#settings-default-inst').selectOption('ukulele');
    await dlg.getByRole('button', { name: 'C D E' }).click();
    await dlg.locator('button', { hasText: 'A+' }).click(); await dlg.locator('button', { hasText: 'A+' }).click();
    await dlg.locator('#settings-font-family').selectOption('serif');
    const sw = dlg.locator('[role=switch]');
    await sw.nth(0).click(); await sw.nth(1).click(); await sw.nth(3).click();
    await dlg.locator('.accent-swatch[data-accent=ocean]').click();
    await page.keyboard.press('PageDown'); const hf = await dlg.locator('.font-mono.mt-1').textContent();
    const v3state = await measure(page, 'v3'); const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_prefs_v1')));
    await page.screenshot({ path: `${S}/cmp-${label}-changed-v3.png` });
    await openLegacy(page);
    const legacyReads = await page.evaluate(() => ({ uiLanguage, savedInstrument, notationSystem, uiScale, fontFamilyKey, leftHanded, darkMode, handsFreeEnabled, accentTheme, scrollSpeedMultiplier: typeof scrollSpeedMultiplier !== 'undefined' ? scrollSpeedMultiplier : null, title: document.getElementById('settings-title').textContent, dir: document.documentElement.dir }));
    await page.screenshot({ path: `${S}/cmp-${label}-changed-legacy.png` });
    // Al revés: cambios en la app actual → la v3 los lee
    await page.evaluate(() => { setUiLanguage('ar'); setAccentTheme('violet'); toggleDarkMode(); toggleFollowSystemDark(); });
    await openV3(page); await page.waitForTimeout(500);
    const v3reads = await measure(page, 'v3'); const followOn = await page.locator('[role=dialog] [role=switch]').nth(2).getAttribute('aria-checked');
    await page.screenshot({ path: `${S}/cmp-${label}-ar-v3.png` });
    // Escape cierra y devuelve el foco
    await page.keyboard.press('Escape'); const closed = await page.locator('[role=dialog]').count();
    results[`${label}-compat`] = { toastLang, hf, v3state: { title: v3state.title, accent: v3state.accent, dark: v3state.dark, rootFont: v3state.rootFont }, stored, legacyReads, v3reads: { title: v3reads.title, accent: v3reads.accent, dir: v3reads.dir, dark: v3reads.dark, followOn }, escapeClosed: closed === 0 };
    results[`${label}-errors`] = errs; await ctx.close();
  }
  console.log(JSON.stringify(results, null, 1)); await b.close();
})();
