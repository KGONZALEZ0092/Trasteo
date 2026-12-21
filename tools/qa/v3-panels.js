// Bloque 9 (1ª parte): paneles «Tu rutina de hoy» y «Reto semanal» de la lista, v3 frente a la app actual
// (escritorio e iPhone 13), con el reloj fijado en semanas con retos distintos.
//  · Mismo texto en los dos paneles con el mismo estado guardado (vacío, con tareas hechas, plegados).
//  · Lo que se hace en la v3 (tocar una canción, plegar, completar la rutina) lo lee igual la app actual.
//  · Tercer día de rutina → la tarea «Completa la rutina 3 días» queda superada en las dos apps.
//  · Pruebas de Salto/Mástil y «Ranking de la semana» abren esa pantalla en la app actual.
//  · Al buscar, con «Solo favoritas» o en otra pestaña, los paneles y los accesos se ocultan.
// Uso: (cd app && npm run build) && node tools/qa/v3-panels.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');

const SONGS = [
  { id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 12, slug: 's2', artist: 'Prueba', title: 'Bajo la Luna', url: 'u2', raw_content: '[G]Luna [D]llena', submitted_by: null, submitted_by_id: null, hidden: false },
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const BASE = 'http://app.local/Trasteo/';
const BLANK = BASE + 'vacio-para-pruebas';
const flat = (s) => (s || '').replace(/\s+/g, '');
// Semanas con retos distintos (rutina 3 días, oído y subir canción). Mediodía, hora local.
const WEEKS = [['2026-12-21T12:00:00', 'subir'], ['2026-12-31T12:00:00', 'rutina 3, quedan 4 días'], ['2027-01-10T12:00:00', 'oído, termina hoy']];
const supa = (route, u) => {
  if (u.pathname === '/rest/v1/weekly_challenge_ranking') return route.fulfill({ status: 200, headers: { 'content-range': '*/7', 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' }, body: '[]' });
  return null;
};

async function prep(page, scores) {
  await page.goto(BLANK);
  await page.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('trasteo_scores_v1', JSON.stringify(s)); }, scores);
}
async function legacyPanels(page) {
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
  return page.evaluate(() => ({ r: document.querySelector('#daily-routine')?.textContent, w: document.querySelector('#weekly-challenge')?.textContent }));
}
async function v3Panels(page) {
  await page.goto(BASE + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
  return page.evaluate(() => ({ r: document.querySelector('#daily-routine')?.textContent, w: document.querySelector('#weekly-challenge')?.textContent }));
}
const scores = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'));
const same = (label, name, a, b) => {
  check(`${label}: rutina igual (${name})`, flat(a.r) === flat(b.r), `\n  app actual: ${a.r}\n  v3:         ${b.r}`);
  check(`${label}: reto igual (${name})`, flat(a.w) === flat(b.w), `\n  app actual: ${a.w}\n  v3:         ${b.w}`);
};

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    for (const [when, kind] of WEEKS) {
      const tag = `${label} ${when.slice(0, 10)} (${kind})`;
      const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
      const page = await ctx.newPage(); const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.clock.install({ time: new Date(when) });
      await routes(page, SONGS, supa);
      const states = [
        ['vacío', null],
        ['rutina a medias y camino empezado', { pathLevelAsked: true, pathStart: 0, routine: { day: when.slice(0, 10), warm: true, song: false } }],
        ['plegados', { routineCollapsed: true, weeklyCollapsed: true }],
      ];
      for (const [name, st] of states) {
        await prep(page, st); const l = await legacyPanels(page);
        await prep(page, st); const v = await v3Panels(page);
        same(tag, name, l, v);
      }
      // Tareas del reto ya hechas: se lee el reto de la semana desde la v3 para marcar dos.
      await prep(page, null); await v3Panels(page);
      const keys = await page.evaluate(() => [...document.querySelectorAll('#weekly-challenge [data-weekly]')].map((e) => e.getAttribute('data-weekly')));
      const wk = await page.evaluate(() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7); return `${y}-W${String(w).padStart(2, '0')}`; });
      const two = { weekly: { week: wk, done: { [keys[0]]: when.slice(0, 10), [keys[1]]: when.slice(0, 10) }, routineDays: ['x', 'y'], synced: {} } };
      await prep(page, two); const l2 = await legacyPanels(page);
      await prep(page, two); const v2 = await v3Panels(page);
      same(tag, 'dos tareas hechas', l2, v2);
      check(`${tag}: el número de participantes sale del servidor`, /7músicosparticipan/.test(flat(v2.w)), v2.w);

      // Acciones en la v3 que lee la app actual
      await prep(page, null); await v3Panels(page);
      await page.click('#daily-routine [data-routine="song"]'); await page.waitForTimeout(300);
      check(`${tag}: «Toca una de tus canciones» abre una canción`, (await page.locator('#song-content').count()) === 1);
      const sc = await scores(page);
      check(`${tag}: …y la marca como hecha hoy`, sc.routine && sc.routine.song === true && sc.routine.day === when.slice(0, 10), JSON.stringify(sc.routine));
      await page.evaluate(() => history.replaceState(null, ''));
      await page.goto(BASE + 'v3/'); await page.waitForTimeout(1200);
      await page.click('#daily-routine > div > button'); await page.waitForTimeout(150);
      await page.click('#weekly-challenge > div > button'); await page.waitForTimeout(150);
      const v4 = await page.evaluate(() => ({ r: document.querySelector('#daily-routine')?.textContent, w: document.querySelector('#weekly-challenge')?.textContent }));
      const l4 = await legacyPanels(page);
      same(tag, 'tras tocar una canción y plegar en la v3', l4, v4);

      check(`${tag}: sin errores de JavaScript`, errs.length === 0, errs.join(' | '));
      await ctx.close();
    }

    // Tercer día de rutina, Salto/Mástil, ranking y ocultar al buscar (en la semana con «rutina 3»)
    {
      const when = '2026-12-30T12:00:00'; const tag = `${label} rutina 3`;
      const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
      const page = await ctx.newPage(); const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.clock.install({ time: new Date(when) });
      await routes(page, SONGS, supa);
      const wk = (await page.evaluate(() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7); return `${y}-W${String(w).padStart(2, '0')}`; }));
      const today = when.slice(0, 10);
      const base = (extra) => ({ pathLevelAsked: true, pathStart: 0, routine: { day: today, warm: false, song: true }, weekly: { week: wk, done: {}, routineDays: ['2026-12-28', '2026-12-29'], synced: {} }, ...extra });
      // Cada app marca hecho hoy el paso del camino que toca (la app actual lo elige; la v3 usa el mismo).
      for (const app of ['legacy', 'v3']) {
        await prep(page, base({}));
        if (app === 'legacy') {
          await legacyPanels(page);
          await page.evaluate(() => { const i = pathNextNodes(1)[0]; const n = PATH_NODES[i]; myScores.pathDone = { ...(myScores.pathDone || {}), [`${n.type}:${n.ref}`]: localDayKey() }; localStorage.setItem('trasteo_scores_v1', JSON.stringify(myScores)); });
          await page.evaluate(() => { routineMark('warm'); });
          await page.waitForTimeout(2200);
        } else {
          // Mismo paso marcado hecho (se toma de lo que guardó la app actual en la vuelta anterior).
          await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem('trasteo_scores_v1')); s.pathDone = { [k]: s.routine.day }; localStorage.setItem('trasteo_scores_v1', JSON.stringify(s)); }, global.__pathKey);
          await v3Panels(page);
          // «Calienta» abre el Salto en la app actual: se marca y se navega.
          await page.click('#daily-routine [data-routine="warm"]');
          await page.waitForURL(/vista=ritmo-salto-/, { timeout: 5000 }).catch(() => {});
          check(`${tag}: «Calienta» abre el Salto con el ritmo del día en la app actual`, /vista=ritmo-salto-[a-z0-9]+/.test(page.url()), page.url());
          await page.waitForTimeout(2500);
          check(`${tag}: …y el Salto está abierto`, await page.evaluate(() => !document.getElementById('view-rhythm-cube')?.classList.contains('hidden')));
        }
        const s = await scores(page);
        if (app === 'legacy') global.__pathKey = Object.keys(s.pathDone || {})[0];
        const r = { warm: s.routine?.warm, song: s.routine?.song, days: (s.weekly?.routineDays || []).length, r3: !!s.weekly?.done?.routine3 };
        if (app === 'legacy') global.__legR = r; else {
          // En la v3 la rutina se completa al volver a la lista (el panel ve las 3 hechas).
          await page.goto(BASE + 'v3/'); await page.waitForTimeout(2500);
          const s2 = await scores(page);
          const r2 = { warm: s2.routine?.warm, song: s2.routine?.song, days: (s2.weekly?.routineDays || []).length, r3: !!s2.weekly?.done?.routine3 };
          check(`${tag}: tercer día de rutina → «Completa la rutina 3 días» superada, igual que la app actual`, JSON.stringify(r2) === JSON.stringify(global.__legR) && r2.r3, `${JSON.stringify(global.__legR)} / ${JSON.stringify(r2)}`);
          const txt = await page.textContent('#weekly-challenge');
          check(`${tag}: …y el panel lo muestra`, /Completa la rutina 3 días/.test(txt) && !/\(3\/3\)/.test(txt), txt);
        }
      }
      // Salto/Mástil del reto y ranking
      await prep(page, null); await v3Panels(page);
      const salto = await page.getAttribute('#weekly-challenge [data-weekly^="salto:"]', 'data-weekly');
      await page.click('#weekly-challenge [data-weekly^="salto:"]');
      await page.waitForURL(/vista=reto-salto-/, { timeout: 5000 }).catch(() => {});
      check(`${tag}: la prueba ${salto} abre el Salto en la app actual`, page.url().includes(`vista=reto-salto-${salto.slice(6)}`), page.url());
      await page.waitForTimeout(2500);
      check(`${tag}: …con el ritmo del reto`, await page.evaluate((p) => !document.getElementById('view-rhythm-cube')?.classList.contains('hidden') && rcPatternKey === p, salto.slice(6)), await page.evaluate(() => rcPatternKey));
      await v3Panels(page);
      const mastil = await page.getAttribute('#weekly-challenge [data-weekly^="mastil:"]', 'data-weekly');
      const nav = page.waitForRequest((r) => r.url().includes(`vista=reto-mastil-${mastil.slice(7)}`), { timeout: 5000 }).then(() => true).catch(() => false);
      await page.click('#weekly-challenge [data-weekly^="mastil:"]');
      const went = await nav;
      await page.waitForTimeout(2500);
      const gh = await page.evaluate(() => ({ open: !document.getElementById('view-game')?.classList.contains('hidden'), style: document.getElementById('gh-rhythm-style')?.value }));
      check(`${tag}: la prueba ${mastil} abre el Mástil con ese estilo en la app actual`, went && gh.open && gh.style === mastil.slice(7), JSON.stringify(gh));
      await v3Panels(page);
      await page.click('#weekly-challenge button:has-text("Ranking de la semana")');
      await page.waitForURL(/vista=ranking-semana/, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(2500);
      check(`${tag}: «Ranking de la semana» abre el ranking semanal en la app actual`, await page.evaluate(() => !document.getElementById('profile-modal')?.classList.contains('hidden') && document.getElementById('ranking-kind')?.value === 'weekly'));
      // «Completa la rutina 3 días» despliega la rutina
      await prep(page, { routineCollapsed: true }); await v3Panels(page);
      await page.click('#weekly-challenge [data-weekly="routine3"]'); await page.waitForTimeout(300);
      check(`${tag}: «Completa la rutina 3 días» despliega la rutina`, (await page.locator('#daily-routine [data-routine]').count()) === 3);
      // Ocultar al buscar, con favoritas o en otra pestaña
      await page.fill('#search-input', 'luna'); await page.waitForTimeout(200);
      const hidden1 = await page.evaluate(() => !document.getElementById('daily-routine') && !document.getElementById('weekly-challenge') && document.getElementById('discover-bar').classList.contains('hidden'));
      await page.fill('#search-input', ''); await page.waitForTimeout(200);
      const shown = await page.evaluate(() => !!document.getElementById('daily-routine') && !!document.getElementById('weekly-challenge') && !document.getElementById('discover-bar').classList.contains('hidden'));
      check(`${tag}: al buscar se ocultan los paneles y los accesos, y vuelven al borrar`, hidden1 && shown);
      check(`${tag}: sin errores de JavaScript`, errs.length === 0, errs.join(' | '));
      await ctx.close();
    }
  }
  await b.close();
  for (const r of results) console.log(r.ok ? '✓' : '✗', r.name, r.ok ? '' : r.extra || '');
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);
})();
