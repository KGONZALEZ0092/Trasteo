// Bloque 6 (parte 1) de la v3: cuenta e inicio de sesión (escritorio e iPhone 13), con Supabase simulado
// en memoria (supa-mock.js). Comprueba:
//  · entrar con correo y contraseña (y el error de contraseña incorrecta), bienvenida y botón de cuenta;
//  · la fusión al entrar: favoritas, notas, setlists, etiquetas y ajustes del dispositivo y de la nube;
//  · que la app actual ve la misma sesión; cambios posteriores que se suben; «Sincronizar»;
//  · cerrar sesión; eliminar cuenta (borra los datos y llama a delete_user_account, B1);
//  · aviso cuando faltan las tablas de setlists y notas (H8 sin ejecutar).
// Uso: (cd app && npm run build) && node tools/qa/v3-auth.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const { createSupaMock } = require('./supa-mock');

const SONGS = [
  { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 13, slug: 's3', artist: 'Árbol', title: 'Zeta', url: 'u3', raw_content: '[Eb]Mi bemol [Cm]menor', submitted_by: null, submitted_by_id: null, hidden: false },
];
const USER = { id: 'u-1', email: 'ana@example.com', password: 'secreta1', name: 'Ana' };
const seed = () => ({
  profiles: [{ id: USER.id, artist_name: 'Ana', preferences: { darkMode: true, baseSongMeta: { 13: { tags: ['nube'] } } } }],
  user_favorites: [{ user_id: USER.id, song_id: 13 }],
  user_song_notes: [{ user_id: USER.id, song_id: '13', content: 'nota de la nube' }],
  user_setlists: [{ id: 'sl-nube', user_id: USER.id, name: 'Nube', song_ids: [13], song_meta: {} }],
  user_subscriptions: [], custom_songs: [{ id: 'c1', user_id: USER.id }, { id: 'c2', user_id: 'otro' }],
});
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const v3Boot = async (page) => { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1200); };
const toastText = (page) => page.evaluate(() => document.getElementById('toast-msg')?.textContent || '');
const openAccount = async (page, mobile) => {
  if (mobile) { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.locator('#bn-sheet button', { hasText: 'Cuenta' }).click(); }
  else await page.click('#auth-header-btn');
  await page.waitForTimeout(200);
};
const login = async (page, pass) => {
  await page.getByLabel('Correo electrónico').fill(USER.email); await page.getByLabel('Contraseña', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Entrar en mi cuenta' }).click(); await page.waitForTimeout(700);
};
const ls = (page) => page.evaluate(() => ({
  user: localStorage.getItem('trasteo_user_v1'), favs: JSON.parse(localStorage.getItem('trasteo_favs_v1') || '{}'),
  notes: JSON.parse(localStorage.getItem('trasteo_notes_v1') || '{}'), setlists: JSON.parse(localStorage.getItem('trasteo_setlists_v1') || '[]').map((s) => s.name),
  meta: JSON.parse(localStorage.getItem('trasteo_base_song_meta_v1') || '{}'),
  session: Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)),
}));

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const mobile = label === 'mobile';
    const mock = createSupaMock({ users: [USER], tables: seed() });
    const ctx = await b.newContext(opts);
    // La racha de hoy ya contada: su aviso no tapa los que se comprueban aquí (se prueba en v3-requests.js).
    await ctx.addInitScript(() => { const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!localStorage.getItem('trasteo_scores_v1')) localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: k })); });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    page.on('dialog', (d) => d.accept());
    await routes(page, SONGS, mock.handler);

    // Como invitado: favorita, nota y setlist en el dispositivo.
    await v3Boot(page);
    await page.evaluate(() => {
      localStorage.setItem('trasteo_favs_v1', JSON.stringify({ guest: ['11'] }));
      localStorage.setItem('trasteo_notes_v1', JSON.stringify({ 11: 'nota local' }));
      localStorage.setItem('trasteo_setlists_v1', JSON.stringify([{ id: 'sl-local', name: 'Local', songIds: [11], songMeta: {} }]));
    });
    await v3Boot(page);

    await openAccount(page, mobile);
    check(`${label}: «Cuenta» abre la ventana de la v3`, await page.locator('#auth-modal-title').isVisible(), await page.url());
    await login(page, 'mala');
    check(`${label}: contraseña incorrecta avisa y no entra`, /Correo o contraseña incorrectos/.test(await toastText(page)) && await page.locator('#auth-modal-title').isVisible(), await toastText(page));
    await login(page, USER.password);
    check(`${label}: al entrar se cierra la ventana y da la bienvenida`, !(await page.locator('#auth-modal-title').isVisible()) && /Ana/.test(await page.locator('#welcome-popup').textContent().catch(() => '')));
    await page.waitForTimeout(1500);
    if (!mobile) check(`${label}: el botón de cuenta pasa a ámbar`, /amber-500\/20/.test(await page.getAttribute('#auth-header-btn', 'class')));

    const st = await ls(page);
    check(`${label}: sesión guardada como en la app actual`, st.user === USER.email && st.session, st);
    check(`${label}: favoritas fusionadas (dispositivo + nube)`, JSON.stringify((st.favs[USER.email] || []).map(String).sort()) === '["11","13"]', st.favs);
    check(`${label}: favoritas subidas a la nube`, mock.db.user_favorites.map((r) => String(r.song_id)).sort().join() === '11,13', mock.db.user_favorites);
    check(`${label}: notas fusionadas y subidas`, st.notes[11] === 'nota local' && st.notes[13] === 'nota de la nube' && mock.db.user_song_notes.some((r) => String(r.song_id) === '11'), { st: st.notes, db: mock.db.user_song_notes });
    check(`${label}: setlists fusionadas y subidas`, st.setlists.includes('Local') && st.setlists.includes('Nube') && mock.db.user_setlists.some((r) => r.name === 'Local'), { st: st.setlists, db: mock.db.user_setlists });
    check(`${label}: etiquetas y modo oscuro traídos de la nube`, (st.meta[13]?.tags || [])[0] === 'nube' && await page.evaluate(() => document.body.classList.contains('dark-mode')), st.meta);
    const prefsUp = mock.db.profiles[0].preferences;
    check(`${label}: ajustes subidos a profiles.preferences`, prefsUp && prefsUp.darkMode === true && prefsUp.baseSongMeta && 'instrument' in prefsUp, prefsUp);

    // Cambio posterior: quitar una favorita se refleja en la nube.
    await page.locator('main > div[role=button]', { hasText: 'Zeta' }).getByRole('button', { name: /favorit/i }).first().click(); await page.waitForTimeout(500);
    check(`${label}: quitar favorita se sube`, mock.db.user_favorites.map((r) => String(r.song_id)).join() === '11', mock.db.user_favorites);

    await openAccount(page, mobile);
    check(`${label}: banner de sesión con el nombre`, /Sesión activa/.test(await page.locator('[role=dialog]').textContent()) && /Ana/.test(await page.locator('[role=dialog]').textContent()));
    await page.getByRole('button', { name: 'Sincronizar todo con la nube' }).click(); await page.waitForTimeout(900);
    check(`${label}: «Sincronizar» termina bien`, /Sincronización completa/.test(await toastText(page)), await toastText(page));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    // La app actual ve la misma sesión.
    await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2800);
    const leg = await page.evaluate(() => ({ cur: typeof currentUser !== 'undefined' ? currentUser : null, id: typeof cloudUserId !== 'undefined' ? cloudUserId : null }));
    check(`${label}: la app actual reconoce la sesión iniciada en la v3`, leg.cur === USER.email && leg.id === USER.id, leg);

    // Cerrar sesión.
    await v3Boot(page); await openAccount(page, mobile);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click(); await page.waitForTimeout(600);
    const st2 = await ls(page);
    check(`${label}: cerrar sesión borra la sesión y el usuario`, !st2.user && !st2.session && mock.log.includes('logout'), st2);
    if (!mobile) check(`${label}: botón de cuenta vuelve al estilo normal`, /bg-zinc-900/.test(await page.getAttribute('#auth-header-btn', 'class')));

    // Eliminar cuenta.
    await openAccount(page, mobile); await login(page, USER.password); await page.waitForTimeout(1500);
    await openAccount(page, mobile);
    await page.getByRole('button', { name: /Eliminar cuenta/ }).click(); await page.waitForTimeout(900);
    const mine = (t) => mock.db[t].filter((r) => (r.user_id ?? r.id) === USER.id).length;
    check(`${label}: eliminar cuenta borra los datos del usuario`, ['user_favorites', 'user_song_notes', 'user_setlists', 'custom_songs', 'profiles'].every((t) => mine(t) === 0), Object.fromEntries(Object.keys(mock.db).map((t) => [t, mine(t)])));
    check(`${label}: no toca datos de otros usuarios`, mock.db.custom_songs.some((r) => r.user_id === 'otro'));
    check(`${label}: llama a delete_user_account y cierra sesión`, mock.log.includes('rpc:delete_user_account') && !(await ls(page)).session && /Cuenta eliminada/.test(await toastText(page)), { log: mock.log, toast: await toastText(page) });

    check(`${label}: sin errores de JavaScript`, !errs.length, errs);
    await ctx.close();

    // Sin las tablas de H8: aviso claro, y lo demás se sincroniza.
    const mock2 = createSupaMock({ users: [USER], tables: seed(), missing: ['user_setlists', 'user_song_notes'] });
    const ctx2 = await b.newContext(opts);
    // La racha de hoy ya contada: su aviso no tapa los que se comprueban aquí (se prueba en v3-requests.js).
    await ctx2.addInitScript(() => { const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!localStorage.getItem('trasteo_scores_v1')) localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: k })); });
    const p2 = await ctx2.newPage(); const errs2 = []; p2.on('pageerror', (e) => errs2.push(String(e)));
    await routes(p2, SONGS, mock2.handler);
    await v3Boot(p2); await openAccount(p2, mobile); await login(p2, USER.password);
    const toasts = []; for (let i = 0; i < 12; i++) { toasts.push(await toastText(p2)); await p2.waitForTimeout(150); }
    check(`${label}: sin tablas de H8 avisa de que setlists y notas quedan en el dispositivo`, toasts.some((x) => /aún no está activada en el servidor/.test(x)), [...new Set(toasts)]);
    check(`${label}: sin tablas de H8 las favoritas sí se sincronizan`, (await ls(p2)).favs[USER.email]?.map(String).includes('13'));
    check(`${label}: sin tablas de H8 no hay errores de JavaScript`, !errs2.length, errs2);
    await ctx2.close();
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + JSON.stringify(r.extra).slice(0, 1500)}`);
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
