// Sustitución de la app: Trasteo 3.0 en /Trasteo/ y Trasteo clásico en /Trasteo/clasica/, tal como se publica
// (web montada con tools/deploy/build-site.mjs y servida por un servidor local real, con service worker).
// Comprueba, en escritorio e iPhone 13:
//  · la raíz abre la v3 (con manifiesto, iconos y service worker); /v3/ redirige a la raíz;
//  · lo que la v3 aún no tiene se abre en la clásica con todos sus parámetros (?vista=salto, ?cancion=…,
//    ?trasteo_share=…, ?pro=…) y las pantallas de la v3 (?vista=afinador…) se quedan en la v3;
//  · los puentes de la v3 (Mástil, Banda, setlists de grupo, «Más opciones» de Ajustes) abren la clásica en su sitio;
//  · la clásica tiene «Volver a Trasteo», usa el manifiesto y el service worker de la raíz y comparte los datos;
//  · sin conexión, la v3 y la clásica vuelven a abrir;
//  · un usuario con la app anterior instalada (service worker viejo) pasa a la v3 y se borra la copia vieja.
// Uso: (cd app && TRASTEO_BASE=/Trasteo/ VITE_CLASSIC_PATH=/Trasteo/clasica/ npx vite build --outDir /ruta/dist)
//      && APP_DIST=/ruta/dist node tools/deploy/build-site.mjs /ruta/site && SITE=/ruta/site node tools/qa/site-switch.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { ROOT } = require('./lib');

const SITE = path.resolve(process.env.SITE || '');
if (!fs.existsSync(path.join(SITE, 'clasica/index.html'))) { console.error('Falta SITE (web montada)'); process.exit(2); }
const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 12, slug: 's2', artist: 'Prueba', title: 'Canción Dos', url: 'u2', raw_content: '[C]Otra [G]más', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
const FA = path.dirname(require.resolve('@fortawesome/fontawesome-free/package.json'));

// Servidor real (localhost es contexto seguro: el service worker funciona). OLD=true sirve la web de antes.
let OLD = false;
const OLD_SITE = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-old-'));
for (const f of ['index.html', 'sw.js', 'manifest.json']) fs.copyFileSync(path.join(ROOT, f), path.join(OLD_SITE, f));
fs.cpSync(path.join(ROOT, 'icons'), path.join(OLD_SITE, 'icons'), { recursive: true });
const type = (f) => f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.mp3') ? 'audio/mpeg' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream';
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith('/Trasteo/')) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice('/Trasteo/'.length));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const f = path.join(OLD ? OLD_SITE : SITE, rel);
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': type(f), 'Cache-Control': 'no-cache' }); res.end(fs.readFileSync(f));
});

async function externals(ctx) {
  await ctx.route(/^https?:\/\/(?!localhost)/, async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdnjs.cloudflare.com' && u.pathname.includes('font-awesome')) { const f = path.join(FA, u.pathname.split('/6.4.0/')[1]); if (fs.existsSync(f)) return route.fulfill({ body: fs.readFileSync(f), contentType: type(f) }); }
    if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('supabase-js')) return route.fulfill({ body: SUPA, contentType: 'text/javascript' });
    if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ contentType: 'text/javascript', body: 'window.tailwind={config:{}};' });
    if (u.hostname.endsWith('supabase.co')) {
      if (u.pathname === '/rest/v1/songs') return route.fulfill({ body: JSON.stringify(SONGS), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
      if (u.pathname.startsWith('/rest/v1/')) return route.fulfill({ body: '[]', contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
      return route.fulfill({ status: 401, body: '{}', contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
    }
    return route.fulfill({ status: 503, body: '' });
  });
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = `http://localhost:${server.address().port}/Trasteo/`;
  const b = await chromium.launch();
  const errs = [];
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 });
    await externals(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|503/.test(m.text())) errs.push(`${label}: ${m.text().slice(0, 160)}`); });
    const at = () => new URL(page.url());
    const isV3 = () => page.evaluate(() => !!document.querySelector('#root #search-input'));
    const isClassic = () => page.evaluate(() => location.pathname.endsWith('/clasica/') && !!document.getElementById('view-song') && !!document.getElementById('classic-back'));
    const go = async (u, wait = 1500) => { await page.goto(u, { waitUntil: 'load' }); await page.waitForTimeout(wait); };

    // 1) La raíz es la v3
    await go(BASE, 2500);
    const head = await page.evaluate(async () => {
      const man = document.querySelector('link[rel="manifest"]')?.href; const ico = document.querySelector('link[rel="apple-touch-icon"]')?.href;
      const st = async (u) => u ? (await fetch(u)).status : 0;
      return { title: document.title, man: await st(man), ico: await st(ico), robots: !!document.querySelector('meta[name="robots"]') };
    });
    check(`${label}: /Trasteo/ abre Trasteo 3.0 (título, manifiesto e icono)`, await isV3() && /^Trasteo — /.test(head.title) && head.man === 200 && head.ico === 200 && !head.robots, head);
    await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.getRegistration().then((r) => !!r?.active), null, { timeout: 8000 }).catch(() => {});
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
    const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { scope: r?.scope, controlled: !!navigator.serviceWorker.controller, caches: await caches.keys() }; });
    check(`${label}: service worker de la raíz activo y controlando la página`, sw.controlled && /\/Trasteo\/$/.test(sw.scope || '') && sw.caches.includes('trasteo-v3-shell'), sw);

    // 2) Pantallas de la v3 se quedan; lo demás va a la clásica con sus parámetros
    await go(`${BASE}?vista=afinador`);
    check(`${label}: ?vista=afinador se queda en la v3 (afinador abierto)`, at().pathname === '/Trasteo/' && await page.locator('#tuner-view, [data-view="tuner"], h2:has-text("Afinador")').count() > 0, page.url());
    await go(`${BASE}?vista=mastil`, 1800);
    check(`${label}: ?vista=mastil se queda en la v3 (Mástil abierto)`, at().pathname === '/Trasteo/' && await page.evaluate(() => !!document.getElementById('view-game') && !!document.getElementById('root')), page.url());
    for (const [q, what, test] of [
      ['?vista=salto', 'el Salto (o, sin PRO, la ventana del plan PRO, como en la app anterior)', () => page.evaluate(() => !document.getElementById('view-rhythm-cube').classList.contains('hidden') || !!document.querySelector('#pro-modal:not(.hidden)'))],
      ['?cancion=11', 'la canción', () => page.evaluate(() => !document.getElementById('view-song').classList.contains('hidden'))],
      ['?vista=ajustes', 'Ajustes', () => page.evaluate(() => !document.getElementById('settings-modal').classList.contains('hidden'))],
      ['?vista=setlists', 'la pestaña de setlists', () => page.evaluate(() => /amber-500/.test(document.getElementById('tab-setlists').className))],
    ]) {
      await go(BASE + q, 2600);
      check(`${label}: ${q} lleva a Trasteo clásico y abre ${what}`, at().pathname === '/Trasteo/clasica/' && await isClassic() && await test(), page.url());
    }
    await go(`${BASE}?pro=cancel`, 2600);
    check(`${label}: la vuelta del pago (?pro=…) la atiende Trasteo clásico`, at().pathname === '/Trasteo/clasica/' && !/pro=/.test(at().search), page.url());
    await go(`${BASE}v3/?vista=escalas`, 2000);
    check(`${label}: /Trasteo/v3/ redirige a la raíz conservando la dirección (escalas abiertas en la v3)`, at().pathname === '/Trasteo/' && at().search === '?vista=escalas' && await page.evaluate(() => !!document.querySelector('#root') && /Escalas/.test(document.body.textContent)), page.url());

    // 3) Puentes desde la v3
    const bridge = async (name, act, expect) => {
      await go(BASE, 1800); await act(); await page.waitForURL(/\/clasica\//, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(2600);
      check(`${label}: ${name} abre Trasteo clásico en su sitio`, at().pathname === '/Trasteo/clasica/' && await expect(), page.url());
    };
    // El Mástil ya es de la v3: se abre en la raíz, sin ir a la clásica
    await go(BASE, 1800);
    if (label === 'desktop') await page.click('#game-header-btn'); else { await page.locator('#bottom-nav button', { hasText: 'Juegos' }).click(); await page.locator('.bn-panel button', { hasText: 'Mástil' }).click(); }
    await page.waitForTimeout(1200);
    check(`${label}: «Mástil» (juegos) se abre en la v3`, at().pathname === '/Trasteo/' && await page.evaluate(() => !!document.getElementById('view-game') && !!document.getElementById('root')), page.url());
    await bridge('«Banda» de la canción', async () => { await page.getByText('Canción Uno').first().click(); await page.waitForTimeout(400); if (label === 'mobile' && !(await page.locator('#song-band-btn').isVisible())) await page.locator('button', { hasText: 'Controles' }).first().click(); await page.click('#song-band-btn'); },
      () => page.evaluate(() => !document.getElementById('view-song').classList.contains('hidden') && /Canción Uno/.test(document.getElementById('view-song').textContent)));
    await bridge('«Setlists de grupo»', async () => { await page.locator('button[aria-pressed]', { hasText: 'Setlists' }).first().click(); await page.click('#setlists-group-btn'); },
      () => page.evaluate(() => /amber-500/.test(document.getElementById('tab-setlists').className)));
    await bridge('«Más opciones» de Ajustes', async () => { if (label === 'desktop') await page.click('#settings-header-btn'); else { await page.locator('#bottom-nav button', { hasText: 'Cuenta' }).click(); await page.locator('.bn-panel button', { hasText: 'Ajustes' }).click(); } await page.click('#settings-classic-btn'); },
      () => page.evaluate(() => !document.getElementById('settings-modal').classList.contains('hidden')));

    // 4) La clásica: manifiesto e iconos de la raíz, mismo service worker, «Volver a Trasteo» y datos compartidos
    await go(`${BASE}clasica/`, 2600);
    const cl = await page.evaluate(async () => {
      const st = async (u) => (await fetch(u)).status;
      const r = await navigator.serviceWorker.getRegistration();
      return { man: await st(document.querySelector('link[rel="manifest"]').href), ico: await st(document.querySelector('link[rel="apple-touch-icon"]').href), scope: r?.scope, regs: (await navigator.serviceWorker.getRegistrations()).length, back: document.getElementById('classic-back')?.getAttribute('href'), backVisible: !!document.getElementById('classic-back')?.getBoundingClientRect().width };
    });
    check(`${label}: Trasteo clásico usa el manifiesto, los iconos y el service worker de la raíz`, cl.man === 200 && cl.ico === 200 && /\/Trasteo\/$/.test(cl.scope || '') && cl.regs === 1, cl);
    await page.evaluate(() => localStorage.setItem('trasteo_favs_v1', JSON.stringify({ guest: [11] })));
    await page.click('#classic-back'); await page.waitForTimeout(2000);
    if (label === 'desktop') await page.locator('button[aria-label="Favoritas"]').first().click(); else await page.locator('#bottom-nav button', { hasText: 'Favoritos' }).click();
    await page.waitForTimeout(400);
    const favOn = await page.evaluate(() => /Canción Uno/.test(document.body.textContent) && !/Canción Dos/.test(document.getElementById('root').textContent));
    check(`${label}: «Volver a Trasteo» vuelve a la v3 y comparte los datos (favorita marcada en la clásica)`, at().pathname === '/Trasteo/' && await isV3() && favOn && cl.backVisible, { url: page.url(), favOn });

    // 5) Sin conexión
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' }).catch(() => {}); await page.waitForTimeout(2000);
    const offV3 = await isV3();
    await page.goto(`${BASE}clasica/`, { waitUntil: 'load' }).catch(() => {}); await page.waitForTimeout(2500);
    const offCl = await page.evaluate(() => !!document.getElementById('view-song')).catch(() => false);
    await ctx.setOffline(false);
    check(`${label}: sin conexión vuelven a abrir la v3 (${offV3}) y la clásica (${offCl})`, offV3 && offCl);
    await ctx.close();
  }

  // 6) Usuario con la app anterior (service worker viejo y su copia guardada)
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await externals(ctx);
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(`migración: ${e.message}`));
    OLD = true;
    await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(2500);
    await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.active), null, { timeout: 8000 }).catch(() => {});
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
    const before = await page.evaluate(async () => ({ caches: await caches.keys(), legacy: !!document.getElementById('view-song') && !document.getElementById('root') }));
    OLD = false; // se publica la nueva web
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(3500);
    const first = await page.evaluate(() => !!document.querySelector('#root #search-input'));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500);
    const after = await page.evaluate(async () => ({ v3: !!document.querySelector('#root #search-input'), caches: await caches.keys(), controlled: !!navigator.serviceWorker.controller }));
    check('migración: con el service worker viejo, al publicar la nueva web se abre la v3 y se borra la copia de la app anterior',
      before.legacy && before.caches.includes('trasteo-shell-v1') && first && after.v3 && !after.caches.includes('trasteo-shell-v1') && after.caches.includes('trasteo-v3-shell') && after.controlled, { before, first, after });
    await ctx.close();
  }
  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 6));
  await b.close(); server.close();
  for (const x of results) console.log(`${x.ok ? '✓' : '✗'} ${x.name}${x.ok ? '' : '\n    ' + JSON.stringify(x.extra).slice(0, 700)}`);
  console.log(`\n${results.filter((x) => x.ok).length}/${results.length} comprobaciones correctas`);
  process.exit(results.every((x) => x.ok) ? 0 : 1);
})();
