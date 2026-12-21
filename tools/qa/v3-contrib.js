// Bloque 6 (parte 2) de la v3: subir canciones y versiones, importador de acordes y votos (escritorio e
// iPhone 13), con Supabase simulado en memoria. Lo que la v3 envía al servidor se compara con lo que envía
// la app actual con los mismos datos.
// Uso: (cd app && npm run build) && node tools/qa/v3-contrib.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const { createSupaMock } = require('./supa-mock');

const SONGS = [
  { id: 11, slug: 'prueba/cancion-uno', artist: 'Prueba', title: 'Canción Uno', url: 'https://www.trasteo.com/prueba/cancion-uno', raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba', submitted_by: null, submitted_by_id: null, hidden: false },
];
const USER = { id: 'u-1', email: 'ana@example.com', password: 'secreta1', name: 'Ana' };
const OVER = 'Mi canción - Autor Nuevo\n\nAm          G\nEsta es la primera línea\nF           E\nY aquí va la segunda línea\nAm      Dm\nUna tercera más larga\nE7          Am\nY por fin la cuarta';
const VERSION = '[C]Otra forma de [G]tocarla\n[Am]con su letra [F]aquí\n[C]y otra línea [G]más\n[F]para acabar [C]bien';
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const strip = (rows) => rows.map(({ id, fetched_at, ...r }) => r); // eslint-disable-line no-unused-vars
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
const freshMock = () => createSupaMock({ users: [USER], tables: { songs: SONGS, song_versions: [], song_votes: [], song_scores: [], profiles: [], user_favorites: [], user_song_notes: [], user_setlists: [], user_subscriptions: [] } });

async function newPage(b, opts, mock) {
  const ctx = await b.newContext(opts);
  // La racha de hoy ya contada: su aviso no tapa los que se comprueban aquí (se prueba en v3-requests.js).
  await ctx.addInitScript(() => { const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!localStorage.getItem('trasteo_scores_v1')) localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: k })); });
  const page = await ctx.newPage(); await page.addInitScript(TOAST_LOG);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('dialog', (d) => d.accept());
  await routes(page, SONGS, mock.handler);
  return { ctx, page, errs };
}
const v3Boot = async (page) => { await page.goto('http://app.local/Trasteo/v3/', { waitUntil: 'load' }); await page.waitForTimeout(1200); };
const legacyBoot = async (page) => { await page.goto('http://app.local/Trasteo/', { waitUntil: 'load' }); await page.waitForTimeout(2300); await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove()); };

// La app actual: rellena el formulario y publica (como al pulsar «Guardar canción»).
const legacyPublish = (page, f) => page.evaluate(async (f) => {
  openCreateSongModal();
  for (const [id, v] of Object.entries({ 'new-song-title': f.title, 'new-song-artist': f.artist, 'new-song-key': f.key, 'new-song-version-label': f.label, 'new-song-tags': f.tags, 'new-song-author': f.author, 'new-song-content': f.content })) document.getElementById(id).value = v;
  await saveNewSong({ preventDefault() {} });
  await new Promise((r) => setTimeout(r, 300));
  return document.getElementById('toast-msg')?.textContent || '';
}, f);
const v3Fill = async (page, f) => {
  await page.fill('#new-song-title', f.title); await page.fill('#new-song-artist', f.artist); await page.selectOption('#new-song-key', f.key);
  await page.fill('#new-song-version-label', f.label); await page.fill('#new-song-tags', f.tags);
  if (f.author !== undefined && await page.locator('#new-song-author').count()) await page.fill('#new-song-author', f.author);
  await page.fill('#new-song-content', f.content);
};
const openMeta = async (page) => {
  const mini = page.locator('#song-controls-mini button');
  if (await mini.isVisible().catch(() => false) && await mini.getAttribute('aria-expanded') === 'false') await mini.click();
  const btn = page.locator('button[title="Versiones y etiquetas"]');
  if (await btn.getAttribute('aria-expanded') !== 'true') await btn.click();
  await page.waitForTimeout(150);
};
const v3Publish = async (page, f) => { await v3Fill(page, f); await page.click('#save-new-song-btn'); await page.waitForTimeout(700); return toastText(page); };

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    // ---------- Importador: mismo resultado que la app actual ----------
    {
      const mock = freshMock(); const { ctx, page, errs } = await newPage(b, opts, mock);
      await legacyBoot(page);
      const leg = await page.evaluate((txt) => { openCreateSongModal(); document.getElementById('new-song-content').value = txt; convertCurrentChords();
        return { title: document.getElementById('new-song-title').value, artist: document.getElementById('new-song-artist').value, key: document.getElementById('new-song-key').value, content: document.getElementById('new-song-content').value }; }, OVER);
      await v3Boot(page);
      check(`${label}: botón «+» en la lista`, await page.locator('#create-song-header-btn').isVisible());
      await page.click('#create-song-header-btn'); await page.waitForTimeout(200);
      check(`${label}: se abre «Nueva canción o versión» con el campo de nombre (sin cuenta)`, await page.locator('#create-song-title').isVisible() && await page.locator('#new-song-author').isVisible());
      await page.fill('#new-song-content', OVER); await page.getByRole('button', { name: 'Convertir texto' }).click(); await page.waitForTimeout(150);
      const v3 = { title: await page.inputValue('#new-song-title'), artist: await page.inputValue('#new-song-artist'), key: await page.inputValue('#new-song-key'), content: await page.inputValue('#new-song-content') };
      check(`${label}: «Convertir texto» da lo mismo que la app actual (letra, título, artista y tono)`, JSON.stringify(v3) === JSON.stringify(leg), { v3, leg });
      check(`${label}: aviso de acordes convertidos`, /Acordes convertidos/.test(await toastText(page)), await toastText(page));
      await page.getByRole('button', { name: 'Deshacer' }).click();
      check(`${label}: «Deshacer» recupera el texto pegado`, (await page.inputValue('#new-song-content')) === OVER);
      // Cerrar con texto: aviso con «Volver» que reabre con el texto.
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      check(`${label}: al cerrar con texto avisa y ofrece «Volver»`, /tu texto sigue guardado/.test(await toastText(page)));
      await page.getByRole('button', { name: 'Volver' }).click(); await page.waitForTimeout(200);
      check(`${label}: «Volver» reabre con el texto`, (await page.inputValue('#new-song-content')) === OVER);
      // Antispam: mismo aviso que la actual.
      await page.fill('#new-song-content', '[Am]corta'); await page.click('#save-new-song-btn'); await page.waitForTimeout(200);
      const v3msg = await toastText(page);
      await legacyBoot(page);
      const legMsg = await legacyPublish(page, { title: 'Mi canción', artist: 'Autor Nuevo', key: 'Am', label: '', tags: '', author: '', content: '[Am]corta' });
      check(`${label}: el antispam rechaza igual que la app actual`, v3msg === legMsg && /No se puede publicar/.test(v3msg), { v3msg, legMsg });
      check(`${label}: importador sin errores de JavaScript`, !errs.length, errs);
      await ctx.close();
    }

    // ---------- Publicar como invitado: misma fila que la app actual ----------
    const NEW = { title: 'Mi canción', artist: 'Autor Nuevo', key: 'Em', label: 'Acústica', tags: 'Rumba, #Acústica', author: 'Pepe', content: '[Em]Esta es la primera línea\n[G]Y aquí va la segunda\n[Re]Una tercera más larga\n[Do]Y por fin la cuarta' };
    const VER = { title: 'canción uno', artist: 'PRUEBA', key: 'C', label: '', tags: '', author: 'Pepe', content: VERSION };
    const legMock = freshMock(); const L = await newPage(b, opts, legMock);
    await legacyBoot(L.page);
    await legacyPublish(L.page, NEW); await legacyPublish(L.page, VER);
    await L.ctx.close();

    const mock = freshMock(); const { ctx, page, errs } = await newPage(b, opts, mock);
    await v3Boot(page); await page.click('#create-song-header-btn'); await page.waitForTimeout(150);
    const t1 = await v3Publish(page, NEW);
    check(`${label}: canción nueva publicada`, /Canción publicada/.test(t1), t1);
    check(`${label}: misma fila en public.songs que la app actual`, JSON.stringify(strip(mock.db.songs)) === JSON.stringify(strip(legMock.db.songs)), { v3: strip(mock.db.songs).slice(1), leg: strip(legMock.db.songs).slice(1) });
    check(`${label}: se abre la canción publicada`, await page.locator('#view-song').isVisible() && /Mi canción/.test(await page.locator('#view-song').textContent()));
    const st = await page.evaluate(() => ({ up: JSON.parse(localStorage.getItem('trasteo_uploads_v1') || '{}'), meta: JSON.parse(localStorage.getItem('trasteo_base_song_meta_v1') || '{}') }));
    const newId = mock.db.songs[1]?.id;
    check(`${label}: cuenta la subida del día y guarda las etiquetas`, st.up.n === 1 && JSON.stringify(st.meta[newId]?.tags) === '["Rumba","Acústica"]', st);

    // Misma canción (otro formato del título) → versión nueva tras confirmar.
    await page.goBack(); await page.waitForTimeout(200);
    await page.click('#create-song-header-btn'); await page.waitForTimeout(150);
    await resetToasts(page);
    await v3Publish(page, VER); const t2 = await toastsSeen(page);
    check(`${label}: si la canción existe se publica como versión`, /Versión publicada/.test(t2), t2);
    check(`${label}: misma fila en song_versions que la app actual`, JSON.stringify(strip(mock.db.song_versions)) === JSON.stringify(strip(legMock.db.song_versions)), { v3: strip(mock.db.song_versions), leg: strip(legMock.db.song_versions) });
    await openMeta(page);
    const sel = await page.locator('select[aria-label="Versiones"]').inputValue().catch(() => null);
    check(`${label}: se abre la canción con la versión publicada`, sel === 'sv-' + mock.db.song_versions[0]?.id, sel);

    // Votos como invitado: solo en el dispositivo.
    await page.getByRole('button', { name: 'Pulgar arriba' }).click(); await page.waitForTimeout(150);
    check(`${label}: votar suma en el marcador`, (await page.locator('[data-testid=version-score]').textContent()) === '+1' && (await page.getByRole('button', { name: 'Pulgar arriba' }).getAttribute('aria-pressed')) === 'true');
    check(`${label}: sin cuenta el voto no se envía`, mock.db.song_votes.length === 0);
    await page.getByRole('button', { name: 'Pulgar arriba' }).click(); await page.waitForTimeout(150);
    check(`${label}: repetir el voto lo quita`, (await page.locator('[data-testid=version-score]').textContent()) === '0');

    // «+ Versión»: editor con la versión activa.
    await page.getByRole('button', { name: /\+ Versión/ }).click(); await page.waitForTimeout(150);
    check(`${label}: «+ Versión» abre el editor con la canción y la versión activa`, (await page.inputValue('#new-song-title')) === 'Canción Uno' && (await page.inputValue('#new-song-content')) === VERSION && (await page.inputValue('#new-song-version-label')) === '');
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    // Límite sin cuenta.
    await page.evaluate(() => { const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; localStorage.setItem('trasteo_uploads_v1', JSON.stringify({ day: k, n: 3 })); });
    await page.goBack(); await page.waitForTimeout(150);
    await page.click('#create-song-header-btn'); await page.waitForTimeout(150);
    const t3 = await v3Publish(page, { ...NEW, title: 'Otra distinta' });
    check(`${label}: sin cuenta, máximo 3 subidas al día`, /3 canciones al día/.test(t3) && mock.db.songs.length === 2, t3);
    await page.keyboard.press('Escape');

    // Con sesión: autor de la cuenta y voto enviado a song_votes.
    if (label === 'mobile') { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.locator('#bn-sheet button', { hasText: 'Cuenta' }).click(); }
    else await page.click('#auth-header-btn');
    await page.waitForTimeout(150);
    await page.getByLabel('Correo electrónico').fill(USER.email); await page.getByLabel('Contraseña', { exact: true }).fill(USER.password);
    await page.getByRole('button', { name: 'Entrar en mi cuenta' }).click(); await page.waitForTimeout(1800);
    await page.click('#create-song-header-btn'); await page.waitForTimeout(150);
    check(`${label}: con sesión no se pide el nombre`, !(await page.locator('#new-song-author').count()));
    await v3Publish(page, { ...NEW, title: 'Con cuenta', author: undefined });
    const row = mock.db.songs.find((r) => r.title === 'Con cuenta');
    check(`${label}: con sesión se publica con el nombre y el id de la cuenta`, row && row.submitted_by === 'Ana' && row.submitted_by_id === USER.id, row);
    await page.goBack(); await page.waitForTimeout(200);
    await page.getByText('Canción Uno', { exact: true }).first().click(); await page.waitForTimeout(250);
    await openMeta(page);
    await page.getByRole('button', { name: 'Pulgar abajo' }).click(); await page.waitForTimeout(400);
    check(`${label}: con sesión el voto se envía a song_votes (como la app actual)`, JSON.stringify(mock.db.song_votes) === JSON.stringify([{ song_id: '11', user_id: USER.id, value: -1 }]), mock.db.song_votes);
    await page.getByRole('button', { name: 'Pulgar abajo' }).click(); await page.waitForTimeout(400);
    check(`${label}: quitar el voto lo borra de song_votes`, mock.db.song_votes.length === 0, mock.db.song_votes);
    const weekly = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}').weekly || null);
    const uploadTask = weekly && weekly.done && weekly.done.upload;
    check(`${label}: el reto semanal se marca y se envía solo si esta semana pide subir (${uploadTask ? 'sí' : 'no'})`, uploadTask ? mock.log.includes('rpc:complete_weekly_task') : !mock.log.includes('rpc:complete_weekly_task'), { weekly, log: mock.log.filter((x) => x.startsWith('rpc')) });

    check(`${label}: sin errores de JavaScript`, !errs.length && !L.errs.length, [...errs, ...L.errs]);
    await ctx.close();
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + String(JSON.stringify(r.extra)).slice(0, 1500)}`);
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
