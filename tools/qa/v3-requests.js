// Bloque 6 (parte 3) de la v3: peticiones de canciones, barra «¿Qué puedo tocar? / Peticiones» y racha
// diaria (escritorio e iPhone 13), con Supabase simulado. Lo enviado al servidor se compara con la app actual.
// Uso: (cd app && npm run build) && node tools/qa/v3-requests.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const { createSupaMock } = require('./supa-mock');

const SONGS = [
  { id: 11, slug: 'prueba/cancion-uno', artist: 'Prueba', title: 'Canción Uno', url: 'https://www.trasteo.com/prueba/cancion-uno', raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 12, slug: 'grupo/hecha', artist: 'Grupo', title: 'Hecha', url: 'https://www.trasteo.com/grupo/hecha', raw_content: '[C]ya [G]está', submitted_by: 'Luis', submitted_by_id: null, hidden: false },
];
const REQS = [
  { id: 'r1', title: 'Pedida Uno', artist: 'Banda A', votes: 4, created_at: '2026-01-01', fulfilled_at: null, fulfilled_song_id: null, fulfilled_by_name: null },
  { id: 'r2', title: 'Pedida Dos', artist: 'Banda B', votes: 1, created_at: '2026-01-02', fulfilled_at: null, fulfilled_song_id: null, fulfilled_by_name: null },
  { id: 'r3', title: 'Hecha', artist: 'Grupo', votes: 3, created_at: '2025-12-01', fulfilled_at: '2026-01-05', fulfilled_song_id: 12, fulfilled_by_name: 'Luis' },
];
const USER = { id: 'u-1', email: 'ana@example.com', password: 'secreta1', name: 'Ana' };
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
// Registro de todos los avisos mostrados: uno puede tapar a otro (p. ej. el del «Reto semanal» cuando el reto de
// la semana es subir una canción), así que se comprueba lo que se mostró, no solo lo último.
const TOAST_LOG = () => {
  window.__toastLog = [];
  new MutationObserver(() => document.querySelectorAll('[role=status]').forEach((e) => { const t = e.textContent.trim(); if (t && window.__toastLog[window.__toastLog.length - 1] !== t) window.__toastLog.push(t); }))
    .observe(document, { subtree: true, childList: true, characterData: true });
};
const toastText = (page) => page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent).join(' '));
const resetToasts = (page) => page.evaluate(() => { window.__toastLog = []; });
const toastsSeen = (page) => page.evaluate(() => [...(window.__toastLog || []), ...[...document.querySelectorAll('[role=status]')].map((e) => e.textContent)].join(' | '));
const freshMock = () => createSupaMock({ users: [USER], tables: { songs: SONGS, song_versions: [], song_votes: [], song_scores: [], song_requests_ranked: REQS, song_requests: [], song_request_votes: [], profiles: [], user_favorites: [], user_song_notes: [], user_setlists: [], user_subscriptions: [] } });
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
const SCORES0 = { points: 5, dailyStreak: 2, bestDailyStreak: 5, dailyPoints: 40, lastActiveDay: yesterday() };

async function newPage(b, opts, mock, init) {
  const ctx = await b.newContext(opts);
  if (init) await ctx.addInitScript((s) => { if (!localStorage.getItem('trasteo_scores_v1')) localStorage.setItem('trasteo_scores_v1', s); }, JSON.stringify(init));
  const page = await ctx.newPage(); await page.addInitScript(TOAST_LOG);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('dialog', (d) => d.accept());
  await routes(page, SONGS, mock.handler);
  return { ctx, page, errs };
}
const v3Boot = async (page) => { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1300); };
const legacyBoot = async (page) => { await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2500); await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove()); };
const scoresOf = (page) => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'); return { dailyStreak: s.dailyStreak, bestDailyStreak: s.bestDailyStreak, dailyPoints: s.dailyPoints, lastActiveDay: s.lastActiveDay, points: s.points }; });
const login = async (page, mobile) => {
  if (mobile) { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.locator('#bn-sheet button', { hasText: 'Cuenta' }).click(); }
  else await page.click('#auth-header-btn');
  await page.waitForTimeout(150);
  await page.getByLabel('Correo electrónico').fill(USER.email); await page.getByLabel('Contraseña', { exact: true }).fill(USER.password);
  await page.getByRole('button', { name: 'Entrar en mi cuenta' }).click(); await page.waitForTimeout(2000);
};
const openRequests = async (page) => { await page.locator('#discover-bar button', { hasText: 'Peticiones' }).click(); await page.waitForTimeout(400); };
const listRows = (page) => page.locator('#requests-list > div.flex').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const mobile = label === 'mobile';
    // ---------- Racha diaria y barra de inicio, frente a la app actual ----------
    const legMock = freshMock(); const L = await newPage(b, opts, legMock, SCORES0);
    await legacyBoot(L.page);
    const legScores = await scoresOf(L.page);
    const legBar = (await L.page.locator('#discover-bar').innerText()).replace(/\s+/g, '');
    const legRows = await L.page.evaluate(async () => { openRequests(); await new Promise((r) => setTimeout(r, 500)); return [...document.querySelectorAll('#requests-list > div.flex')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()); });
    await L.ctx.close();

    const mock = freshMock(); const { ctx, page, errs } = await newPage(b, opts, mock, SCORES0);
    await v3Boot(page); await page.waitForTimeout(2000);
    const v3Scores = await scoresOf(page);
    check(`${label}: racha diaria sin cuenta igual que la app actual`, JSON.stringify(v3Scores) === JSON.stringify(legScores) && v3Scores.dailyStreak === 3, { v3Scores, legScores });
    check(`${label}: aviso de la racha`, /Racha de 3 días · \+7 puntos/.test(await toastText(page)), await toastText(page));
    check(`${label}: barra «¿Qué puedo tocar? / Peticiones» igual que la actual`, (await page.locator('#discover-bar').innerText()).replace(/\s+/g, '') === legBar, { v3: await page.locator('#discover-bar').innerText(), legBar });

    // ---------- Peticiones sin cuenta ----------
    await openRequests(page);
    const rows = await listRows(page);
    check(`${label}: lista de pendientes igual que la actual`, JSON.stringify(rows) === JSON.stringify(legRows), { rows, legRows });
    await page.getByRole('tab', { name: 'Conseguidas' }).click(); await page.waitForTimeout(100);
    check(`${label}: «Conseguidas» muestra quién la subió`, /Hecha.*Grupo · subida por Luis/.test((await listRows(page)).join('|')), await listRows(page));
    await page.getByRole('button', { name: 'Tocar', exact: true }).click(); await page.waitForTimeout(300);
    check(`${label}: «Tocar» abre la canción conseguida`, await page.locator('#view-song').isVisible() && /Hecha/.test(await page.locator('#view-song').innerText()));
    await page.goBack(); await page.waitForTimeout(200);
    await openRequests(page);
    await page.fill('#request-title', 'canción uno'); await page.fill('#request-artist', 'PRUEBA'); await page.getByRole('button', { name: 'Pedir', exact: true }).click(); await page.waitForTimeout(300);
    check(`${label}: pedir una que ya está la abre`, /ya está en Trasteo/.test(await toastText(page)) && await page.locator('#view-song').isVisible());
    await page.goBack(); await page.waitForTimeout(200);
    await openRequests(page);
    await page.fill('#request-title', 'Nueva Pedida'); await page.fill('#request-artist', 'Alguien'); await page.getByRole('button', { name: 'Pedir', exact: true }).click(); await page.waitForTimeout(300);
    check(`${label}: sin cuenta, pedir lleva a iniciar sesión`, /Inicia sesión para pedir/.test(await toastText(page)) && await page.locator('#auth-modal-title').isVisible() && mock.db.song_requests.length === 0);
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    // ---------- Con cuenta ----------
    await login(page, mobile);
    check(`${label}: con sesión la racha la da el servidor`, mock.log.includes('rpc:claim_daily_checkin') && (await scoresOf(page)).dailyPoints === 20, { log: mock.log.filter((x) => x.startsWith('rpc')), s: await scoresOf(page) });
    await openRequests(page);
    await page.fill('#request-title', 'Nueva Pedida'); await page.fill('#request-artist', 'Alguien'); await page.getByRole('button', { name: 'Pedir', exact: true }).click(); await page.waitForTimeout(400);
    check(`${label}: petición enviada`, /Petición enviada/.test(await toastText(page)), await toastText(page));
    // La misma petición desde la app actual (misma sesión) para comparar la fila.
    const v3Req = mock.db.song_requests.map(({ id, ...r }) => r); // eslint-disable-line no-unused-vars
    await page.fill('#request-title', 'pedida uno'); await page.fill('#request-artist', 'banda a'); await page.getByRole('button', { name: 'Pedir', exact: true }).click(); await page.waitForTimeout(400);
    check(`${label}: si ya estaba pedida, suma tu voto`, /Ya estaba pedida/.test(await toastText(page)) && JSON.stringify(mock.db.song_request_votes.map(({ id, ...r }) => r)) === JSON.stringify([{ request_id: 'r1', user_id: USER.id }]), mock.db.song_request_votes); // eslint-disable-line no-unused-vars
    const heart = page.getByRole('button', { name: 'Yo también la quiero' }).first();
    check(`${label}: el corazón queda marcado y cuenta el voto`, (await heart.getAttribute('aria-pressed')) === 'true' && /5/.test(await heart.innerText()));
    await heart.click(); await page.waitForTimeout(300);
    check(`${label}: volver a pulsar quita el voto`, mock.db.song_request_votes.length === 0 && (await heart.getAttribute('aria-pressed')) === 'false');
    // «La subo yo» → editor con título y artista; al publicar, aviso del premio.
    await page.getByRole('button', { name: 'La subo yo' }).nth(1).click(); await page.waitForTimeout(250);
    check(`${label}: «La subo yo» abre el editor con la canción pedida`, (await page.inputValue('#new-song-title')) === 'Pedida Dos' && (await page.inputValue('#new-song-artist')) === 'Banda B' && /se marcará sola/.test(await toastText(page)));
    await page.fill('#new-song-content', '[Am]Primera línea larga\n[G]Segunda línea larga\n[F]Tercera línea larga\n[E]Cuarta línea larga');
    await resetToasts(page);
    await page.click('#save-new-song-btn');
    // El aviso del premio sale 1,8 s después de publicar; se espera hasta 6 s por si el móvil va más lento.
    await page.waitForFunction(() => (window.__toastLog || []).some((t) => /conseguida/.test(t)), null, { timeout: 6000 }).catch(() => {});
    const seen = await toastsSeen(page);
    check(`${label}: al publicarla avisa del premio de la petición`, /Petición «Pedida Dos» conseguida: \+30 puntos/.test(seen), seen);

    const legMock2 = freshMock(); const L2 = await newPage(b, opts, legMock2);
    await v3Boot(L2.page); await login(L2.page, mobile); await legacyBoot(L2.page);
    await L2.page.evaluate(async () => { openRequests(); await new Promise((r) => setTimeout(r, 500)); document.getElementById('request-title').value = 'Nueva Pedida'; document.getElementById('request-artist').value = 'Alguien'; await submitSongRequest({ preventDefault() {} }); });
    await L2.page.waitForTimeout(300);
    const legReq = legMock2.db.song_requests.map(({ id, ...r }) => r); // eslint-disable-line no-unused-vars
    check(`${label}: misma fila en song_requests que la app actual`, JSON.stringify(v3Req) === JSON.stringify(legReq) && v3Req.length === 1, { v3Req, legReq });
    await L2.ctx.close();

    check(`${label}: sin errores de JavaScript`, !errs.length && !L.errs.length, [...errs, ...L.errs]);
    await ctx.close();
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + String(JSON.stringify(r.extra)).slice(0, 1500)}`);
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
