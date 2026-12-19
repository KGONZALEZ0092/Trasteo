// Lista y vista de canción de la v3 frente a la app actual (escritorio e iPhone 13), con Supabase simulado:
// mismo orden de la lista y de la búsqueda, y el mismo texto de canción línea a línea (acordes y letra) en
// 7 estados seguidos: base, transponer, cejilla, Do Re Mi, bajar tono, solo acordes y versión fácil.
// Uso: (cd app && npm run build) && OUT=/ruta/capturas node tools/qa/v3-songs.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const S = process.env.OUT || require('os').tmpdir(); // capturas
const ROOT = path.resolve(__dirname, '../..');
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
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
    if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ contentType: 'text/javascript', body: 'window.tailwind={config:{}};' });
    if (u.hostname.endsWith('supabase.co')) {
      if (u.pathname === '/rest/v1/songs') return route.fulfill({ body: JSON.stringify(SONGS), contentType: 'application/json' });
      if (u.pathname.startsWith('/rest/v1/')) return route.fulfill({ body: '[]', contentType: 'application/json' });
      return route.fulfill({ status: 401, body: '{}', contentType: 'application/json' });
    }
    return route.fulfill({ status: 503, body: '' });
  });
}

const SONGS = [
 { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba\n\nEstribillo:\n[Dm]La la [E7]la\n[Bm7b5]raro [C#m]sost [Bb]bem', submitted_by: 'ana', submitted_by_id: null, hidden: false },
 { id: 12, slug: 's2', artist: 'Otra', title: 'Bajo la Luna', url: 'u2', raw_content: 'Bm        G\nTexto con acordes encima\nF#m  D/F#\nsegunda línea\n\ne|---0---2---|\nB|---1---3---|', submitted_by: null, submitted_by_id: null, hidden: false },
 { id: 13, slug: 's3', artist: 'Árbol', title: 'Zeta', url: 'u3', raw_content: '[Eb]Mi bemol [Cm]menor [Ab]la [Bb7]fin', submitted_by: null, submitted_by_id: null, hidden: false },
 { id: 14, slug: 'h', artist: 'X', title: 'Oculta', url: 'u4', raw_content: '[C]x', hidden: true },
];
const STEPS = [
  ['base', null, null],
  ['transponer +2', 'transpose(1);transpose(1)', async (p) => { await p.getByRole('button', { name: 'Subir medio tono' }).click(); await p.getByRole('button', { name: 'Subir medio tono' }).click(); }],
  ['cejilla 3', 'changeCapo(1);changeCapo(1);changeCapo(1)', async (p) => { for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Subir cejilla' }).click(); }],
  ['Do Re Mi', 'toggleNotationSystem()', async (p) => { await p.getByRole('button', { name: 'C D E' }).click(); }],
  ['bajar 5', 'for(let i=0;i<5;i++)transpose(-1)', async (p) => { for (let i = 0; i < 5; i++) await p.getByRole('button', { name: 'Bajar medio tono' }).click(); }],
  ['solo acordes', 'toggleChordsOnly()', async (p) => { await p.getByRole('button', { name: 'Acordes', exact: true }).click(); }],
  ['fácil', 'toggleEasyMode()', async (p) => { await p.locator('button', { hasText: 'Fácil' }).click(); }],
];
const clean = (s) => s;
function extractSong() {
  const el = document.getElementById('song-content'); const kids = [...el.children].slice(0, -1);
  return kids.map((c) => {
    const parts = c.matches('.chord-line,.lyric-line') ? [c] : [...c.querySelectorAll(':scope > .chord-line, :scope > .lyric-line, .seg > .chord-line, .seg > .lyric-line')];
    if (!parts.length) return 'S:' + c.textContent.trim();
    return parts.map((p) => (p.classList.contains('chord-line') ? 'C:' : 'L:') + p.textContent.replace(/\u00a0/g, ' ')).join('|');
  }).join('\n');
}
const legacyContent = async (p) => ({ text: await p.evaluate(extractSong), ...(await p.evaluate(() => ({ key: document.getElementById('transpose-label').textContent, capo: document.getElementById('capo-label').textContent }))) });
const v3Content = async (p) => ({ text: await p.evaluate(extractSong), ...(await p.evaluate(() => ({ key: [...document.querySelectorAll('[aria-live=polite]')].find((e) => e.closest('.ctl-row'))?.textContent, capo: document.querySelector('[aria-label="Subir cejilla"]').previousElementSibling.textContent }))) });
(async () => {
  const b = await chromium.launch(); const report = {};
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await routes(page);
    // Lista
    await page.goto('http://app.local/Trasteo/'); await page.evaluate(() => localStorage.clear());
    await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2500);
    await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
    const legList = await page.evaluate(() => [...document.querySelectorAll('#song-list > div')].map((d) => d.querySelector('span').textContent.trim()));
    await page.fill('#search-input', 'BAJO'); await page.waitForTimeout(300);
    const legSearch = await page.evaluate(() => [...document.querySelectorAll('#song-list > div')].map((d) => d.querySelector('span').textContent.trim()));
    await page.screenshot({ path: `${S}/b5-${label}-list-legacy.png` });
    await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const v3List = await page.evaluate(() => [...document.querySelectorAll('main > div[role=button]')].map((d) => d.querySelector('span').textContent.trim()));
    await page.screenshot({ path: `${S}/b5-${label}-list-v3.png` });
    await page.fill('#search-input', 'BAJO'); await page.waitForTimeout(300);
    const v3Search = await page.evaluate(() => [...document.querySelectorAll('main > div[role=button]')].map((d) => d.querySelector('span').textContent.trim()));
    report[`${label}-lista`] = { igual: JSON.stringify(legList) === JSON.stringify(v3List), legList, v3List, busquedaIgual: JSON.stringify(legSearch) === JSON.stringify(v3Search), legSearch, v3Search };
    // Canciones, estado por estado
    for (const [id, title] of [['demo-trasteo', 'Canción de prueba'], [11, 'Canción Uno'], [12, 'Bajo la Luna'], [13, 'Zeta']]) {
      await page.evaluate(() => { localStorage.setItem('trasteo_easy_v1', '0'); const p = JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}'); p.notation = 'english'; localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); });
      await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2200);
      await page.evaluate((id) => { document.getElementById('trasteo-intro-overlay')?.remove(); openSong(id); }, id); await page.waitForTimeout(200);
      const leg = [];
      for (const [name, js] of STEPS) { if (js) await page.evaluate(js); await page.waitForTimeout(80); leg.push([name, await legacyContent(page)]); }
      if (id === 11) await page.screenshot({ path: `${S}/b5-${label}-song-legacy.png` });
      await page.evaluate(() => { localStorage.setItem('trasteo_easy_v1', '0'); const p = JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}'); p.notation = 'english'; localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); });
      await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
      await page.locator('main > div[role=button]', { hasText: title }).first().click(); await page.waitForTimeout(200);
      if (id === 11) await page.screenshot({ path: `${S}/b5-${label}-song-v3-plegado.png` });
      const mini = page.locator('#song-controls-mini button');
      if (await mini.isVisible() && (await mini.getAttribute('aria-expanded')) === 'false') await mini.click();
      const res = [];
      for (let i = 0; i < STEPS.length; i++) {
        const [name, , act] = STEPS[i]; if (act) await act(page); await page.waitForTimeout(80);
        const v = await v3Content(page); const l = leg[i][1];
        const same = clean(v.text) === clean(l.text) && v.key === l.key && v.capo === l.capo;
        res.push(same ? `${name}: igual` : `${name}: DIFERENTE\n  legacy key=${l.key} capo=${l.capo}\n${clean(l.text)}\n  v3 key=${v.key} capo=${v.capo}\n${clean(v.text)}`);
      }
      if (id === 11) await page.screenshot({ path: `${S}/b5-${label}-song-v3.png` });
      report[`${label}-${title}`] = res;
    }
    // Atrás del navegador vuelve a la lista
    await page.goBack(); await page.waitForTimeout(300);
    report[`${label}-atras`] = await page.locator('#search-input').count() === 1;
    report[`${label}-errores`] = errs; await ctx.close();
  }
  console.log(JSON.stringify(report, null, 1)); await b.close();
})();
