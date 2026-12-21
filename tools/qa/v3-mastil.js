// v3: «Destreza en el Mástil» nativo, comparado con la app clásica.
//  1. Pantalla: carriles, estilos, escalas, tónica, BPM, dificultad, modo y rejilla, iguales en las dos apps,
//     al abrir y tras cambiar estilo, dificultad, BPM, modo y escala. Ajustes guardados con la misma clave y forma.
//  2. Partida con teclado: cuenta atrás, puntos, combo, precisión, pausa, reinicio; el récord se guarda en
//     trasteo_scores_v1 y la clásica lo lee.
//  3. Entradas: botón de la cabecera y ?vista=mastil abren la v3 (no la clásica); «Volver» regresa a la lista.
//  4. Micrófono simulado (rasgueos de guitarra real CC0) en modo canción con G D Em C Am: cada acorde del juego
//     marca su carril; los de fuera (A, E, Dm) nunca marcan otro carril.
// Escritorio e iPhone 13. Uso: node tools/qa/v3-mastil.js (necesita app/dist con la base por defecto y ffmpeg).
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path'); const os = require('os');
const { execFileSync } = require('child_process');
const { routes, ROOT } = require('./lib');

const SONGS = [
  { id: 21, slug: 'm1', artist: 'Prueba', title: 'Cinco Acordes', url: 'm1', raw_content: '[G]Uno [D]dos [Em]tres [C]cuatro [Am]cinco\n[G]Otra [D]vez [Em]la [C]misma [Am]vuelta', submitted_by: null, submitted_by_id: null, hidden: false },
];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra: JSON.stringify(extra).slice(0, 900) }) }); };
const VIEWS = [['escritorio', { viewport: { width: 1366, height: 900 } }], ['iPhone 13', devices['iPhone 13']]];
const errs = [];

async function newPage(b, opts) {
  const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await routes(page, SONGS);
  return { ctx, page };
}
const openLegacy = async (page) => {
  await page.goto('https://app.local/Trasteo/?vista=mastil', { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
  await page.waitForTimeout(300);
};
const openV3 = async (page, q = '?vista=mastil') => { await page.goto('https://app.local/Trasteo/v3/' + q, { waitUntil: 'load' }); await page.waitForTimeout(1200); };
// Lo que se ve del juego (sin depender de cómo esté maquetado)
const state = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const txt = (s) => (q(s)?.textContent || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => !!el && el.offsetParent !== null;
  return {
    title: txt('#game-title'),
    lanes: [...document.querySelectorAll('#gh-lane-buttons button')].map((b) => (b.querySelector('span') || b).textContent.replace(/\s+/g, '')),
    diagrams: [...document.querySelectorAll('#gh-lane-buttons button svg')].length,
    style: q('#gh-rhythm-style')?.value, styles: [...document.querySelectorAll('#gh-rhythm-style option')].map((o) => o.value),
    groups: [...document.querySelectorAll('#gh-rhythm-style optgroup')].map((g) => g.label),
    scale: q('#gh-scale')?.value, scales: [...document.querySelectorAll('#gh-scale option')].map((o) => o.value),
    root: q('#gh-root')?.value, roots: [...document.querySelectorAll('#gh-root option')].map((o) => o.value),
    bpm: txt('#gh-bpm-label'), preview: txt('#gh-rhythm-preview'),
    diff: [...document.querySelectorAll('#gh-diff-bar [role=radio]')].map((b) => b.getAttribute('aria-checked') === 'true' || b.className.includes('bg-emerald') ? b.id : null).filter(Boolean),
    notesOn: !!q('#gh-mode-notes')?.className.includes('bg-amber-500'),
    chordsOn: !!q('#gh-mode-chords')?.className.includes('bg-amber-500'),
    banner: q('#gh-song-banner') && !q('#gh-song-banner').classList.contains('hidden') ? txt('#gh-song-banner-title') + ' | ' + txt('#gh-song-banner-chords') : null,
    score: txt('#gh-score'), combo: txt('#gh-combo'), acc: txt('#gh-accuracy'),
  };
});
const settings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_gh_settings_v1') || 'null'));
const select = (page, sel, v) => page.selectOption(sel, v);

async function uiParity(b, label, opts) {
  const { ctx, page } = await newPage(b, opts);
  await page.goto('https://app.local/Trasteo/v3/vacio'); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('trasteo_mic_later', '1'); });
  const steps = [
    ['al abrir', async () => {}],
    ['estilo Rumba', (p) => select(p, '#gh-rhythm-style', 'rumba')],
    ['dificultad difícil', (p) => p.click('#gh-diff-hard')],
    ['BPM +10', (p) => p.evaluate(() => (document.querySelector('[onclick="changeGameBpm(10)"]') || document.querySelector('#view-game button[aria-label="Más rápido"]')).click())],
    ['modo acordes', (p) => p.click('#gh-mode-chords')],
    ['tónica Re', (p) => select(p, '#gh-root', 'D')],
    ['escala Mayor', (p) => select(p, '#gh-scale', 'major')],
    ['escala Canción', (p) => select(p, '#gh-scale', 'song')],
    ['modo notas en canción', (p) => p.click('#gh-mode-notes')],
  ];
  const out = { legacy: [], v3: [] }, sets = { legacy: null, v3: null };
  for (const app of ['legacy', 'v3']) {
    await page.evaluate(() => localStorage.clear());
    if (app === 'legacy') await openLegacy(page); else await openV3(page);
    for (const [, act] of steps) { await act(page); await page.waitForTimeout(250); out[app].push(await state(page)); }
    sets[app] = await settings(page);
  }
  steps.forEach(([name], i) => {
    const L = { ...out.legacy[i] }, V = { ...out.v3[i] };
    // La clásica abre el juego en canción solo desde una canción; aquí se abre sin ella en las dos.
    const diff = Object.keys(L).filter((k) => JSON.stringify(L[k]) !== JSON.stringify(V[k])).map((k) => ({ k, L: L[k], V: V[k] }));
    check(`${label}: ${name}: pantalla igual que en la clásica`, diff.length === 0, diff);
  });
  check(`${label}: ajustes guardados igual (trasteo_gh_settings_v1)`, JSON.stringify(sets.legacy) === JSON.stringify(sets.v3) && sets.v3, sets);
  check(`${label}: la v3 no abre la clásica`, new URL(page.url()).pathname === '/Trasteo/v3/', page.url());
  await ctx.close();
}

async function play(b, label, opts) {
  const { ctx, page } = await newPage(b, opts);
  await page.goto('https://app.local/Trasteo/v3/vacio'); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('trasteo_mic_later', '1'); });
  await openV3(page);
  const before = await state(page);
  await page.click('#gh-toggle');
  await page.waitForTimeout(600);
  const countdown = await page.evaluate(() => /^\d$/.test((document.querySelector('#gh-notes-layer')?.textContent || '').trim().slice(-1)));
  await page.waitForTimeout(2600);
  const gems = await page.evaluate(() => document.querySelectorAll('#gh-notes-layer .gh-note-gem').length);
  // Golpea el carril de la nota más cercana a la línea durante 6 s
  const t0 = Date.now(); let presses = 0;
  while (Date.now() - t0 < 6000) {
    const lane = await page.evaluate(() => {
      const layer = document.querySelector('#gh-notes-layer'); const H = layer.clientHeight; const hitY = H - 60;
      let best = null, d = 1e9;
      for (const g of layer.querySelectorAll('.gh-note-gem')) { if (g.className.includes('opacity-30')) continue; const y = parseFloat(g.style.top); const dd = Math.abs(y - hitY); if (dd < d) { d = dd; best = g; } }
      return best && d < 14 ? Math.round((parseFloat(best.style.left) - 2) / 20) : -1;
    });
    if (lane >= 0) { await page.keyboard.press(String(lane + 1)); presses++; await page.waitForTimeout(90); } else await page.waitForTimeout(8);
  }
  const mid = await state(page);
  await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const paused = await state(page); await page.waitForTimeout(600);
  const pausedLater = await state(page);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'));
  check(`${label}: cuenta atrás antes de empezar`, countdown, null);
  check(`${label}: caen notas`, gems > 0, gems);
  check(`${label}: el teclado puntúa (puntos, combo y precisión)`, presses > 3 && parseInt(mid.score) > 0 && mid.acc !== before.acc && /%/.test(mid.acc), { presses, mid });
  check(`${label}: espacio pausa (el marcador no cambia)`, paused.score === pausedLater.score, { paused, pausedLater });
  check(`${label}: el récord se guarda en trasteo_scores_v1`, stored.ghScore === parseInt(paused.score) && stored.ghStreak > 0, stored);
  // La clásica lee ese mismo récord
  await openLegacy(page);
  const legacyBest = await page.evaluate(() => { try { return myScores.ghScore; } catch (e) { return null; } });
  check(`${label}: la clásica ve el mismo récord`, legacyBest === stored.ghScore, { legacyBest, stored });
  // Reiniciar
  await openV3(page); await page.click('#gh-toggle'); await page.waitForTimeout(3300); await page.keyboard.press('1'); await page.waitForTimeout(200);
  await page.click('#gh-reset'); await page.waitForTimeout(300);
  const reset = await state(page);
  check(`${label}: reiniciar pone el marcador a cero`, reset.score === '0' && reset.combo === '0x', reset);
  // Entradas y vuelta
  await openV3(page, ''); await page.waitForTimeout(300);
  if (label === 'escritorio') {
    await page.click('#game-header-btn'); await page.waitForTimeout(800);
    check(`${label}: el botón de la cabecera abre el Mástil de la v3`, await page.isVisible('#view-game') && new URL(page.url()).pathname === '/Trasteo/v3/', page.url());
  } else {
    await page.evaluate(() => [...document.querySelectorAll('nav button, nav a')].find((x) => /Juegos/i.test(x.textContent))?.click()); await page.waitForTimeout(500);
    await page.evaluate(() => [...document.querySelectorAll('#bn-sheet button')].find((x) => /Destreza en el Mástil/i.test(x.textContent))?.click()); await page.waitForTimeout(800);
    check(`${label}: Juegos › Mástil abre el Mástil de la v3`, await page.isVisible('#view-game') && new URL(page.url()).pathname === '/Trasteo/v3/', page.url());
  }
  await page.click('#view-game header button[aria-label="Volver"]'); await page.waitForTimeout(500);
  check(`${label}: «Volver» regresa a la lista`, !(await page.isVisible('#view-game')) && await page.isVisible('#song-list, [data-song-list]').catch(() => true), page.url());
  await ctx.close();
}

async function micRun(wav, label, opts) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const { page } = await newPage(b, opts);
  await page.goto('https://app.local/Trasteo/v3/vacio'); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('trasteo_mic_later', '1'); localStorage.setItem('trasteo_gh_settings_v1', JSON.stringify({ style: 'pop', difficulty: 'normal', bpm: 96 })); });
  await openV3(page, '');
  // Abre la canción y, desde ella, Juegos › Mástil (el juego toca la canción abierta)
  await page.evaluate(() => [...document.querySelectorAll('#song-list *')].find((x) => x.children.length === 0 && x.textContent.trim() === 'Cinco Acordes')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => [...document.querySelectorAll('nav button, nav a')].find((x) => /Juegos/i.test(x.textContent))?.click()); await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('#bn-sheet button')].find((x) => /Destreza en el Mástil/i.test(x.textContent))?.click()); await page.waitForTimeout(800);
  const opened = await state(page);
  await page.click('#gh-mode-chords'); await page.waitForTimeout(300);
  const lanes = (await state(page)).lanes;
  await page.click('#gh-toggle'); await page.waitForTimeout(3500);
  await page.evaluate(() => {
    window.__fx = []; const layer = document.querySelector('#gh-fx-layer');
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.classList && n.classList.contains('gh-score-pop')) window.__fx.push({ t: performance.now(), lane: Math.round((parseFloat(n.style.left) - 10) / 20), text: n.textContent });
    }))).observe(layer, { childList: true });
  });
  const micStart = await page.evaluate(() => performance.now());
  await page.click('#gh-mic-btn');
  await page.waitForTimeout(17500);
  const fx = await page.evaluate(() => window.__fx);
  const micLabel = await page.evaluate(() => document.querySelector('#gh-mic-label')?.textContent);
  await b.close();
  return { opened, lanes, fx: fx.map((f) => ({ ...f, rel: (f.t - micStart) / 1000 })), micLabel };
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  if (!process.env.ONLYMIC) for (const [label, opts] of VIEWS) { await uiParity(b, label, opts); await play(b, label, opts); }
  await b.close();

  // ---- Micrófono ----
  const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-v3mastil-'));
  const POOL = ['G', 'D', 'Em', 'C', 'Am'];
  const SEQ = ['G', 'D', 'Em', 'C', 'Am', 'A', 'E', 'Dm', 'G', 'Em', 'C', 'D', 'Am', 'E'];
  const FIRST = 2.0, GAP = 1.0;
  execFileSync('npx', ['tsx', '../tools/qa/chord-wav.ts', DIR, '--seq', 'secuencia', ...SEQ], { cwd: path.join(ROOT, 'app'), stdio: 'inherit' });
  for (const [label, opts] of VIEWS) {
    const r = await micRun(path.join(DIR, 'secuencia.wav'), label, opts);
    const per = SEQ.map(() => []);
    // Un acorde que sigue sonando puede «latir» y volver a dispararse (la clásica tiene la misma regla de ataque):
    // se cuenta aparte si repite el mismo carril que la decisión anterior en menos de 0,8 s.
    const repeats = [];
    const fxs = r.fx.filter((f, i) => { const p = r.fx[i - 1]; const rep = p && p.lane === f.lane && f.lane >= 0 && f.rel - p.rel < 0.8; if (rep) repeats.push(f); return !rep; });
    // La decisión llega 0,1–0,4 s después del rasgueo
    for (const f of fxs) { const k = Math.round((f.rel - FIRST - 0.25) / GAP); if (k >= 0 && k < SEQ.length) per[k].push(f); }
    const rows = per.map((fs_, k) => {
      const ch = SEQ[k], inPool = POOL.includes(ch);
      const marks = fs_.map((f) => (f.lane >= 0 ? r.lanes[f.lane] : 'fallo'));
      return { ch, inPool, marks, right: inPool ? marks.length === 1 && marks[0] === ch : marks.every((m) => m === 'fallo'), wrong: marks.some((m) => m !== 'fallo' && m !== ch) };
    });
    console.log(`${label}: repeticiones del mismo acorde: ${repeats.length}`);
    console.log(`${label}: ` + rows.map((x) => `${x.ch}→${x.marks.join(',') || '—'}`).join('  '));
    check(`${label}: desde la canción, el Mástil se abre en «Canción» con sus acordes`, r.opened.scale === 'song' && /Cinco Acordes/.test(r.opened.banner || ''), r.opened);
    check(`${label}: micrófono: carriles de la canción G D Em C Am`, r.lanes.join(' ') === POOL.join(' '), r.lanes);
    check(`${label}: micrófono encendido (ON)`, r.micLabel === 'ON', r.micLabel);
    check(`${label}: micrófono: cada acorde del juego marca su carril una vez`, rows.filter((x) => x.inPool).every((x) => x.right), rows.filter((x) => x.inPool && !x.right));
    check(`${label}: micrófono: los acordes de fuera nunca marcan otro carril`, rows.filter((x) => !x.inPool).every((x) => x.right), rows.filter((x) => !x.inPool && !x.right));
    check(`${label}: micrófono: ningún carril equivocado ni golpes fuera de los rasgueos`, rows.every((x) => !x.wrong) && fxs.length === per.reduce((a, x) => a + x.length, 0), r.fx);
    check(`${label}: micrófono: como mucho 2 repeticiones del acorde que sigue sonando`, repeats.length <= 2, repeats);
  }
  check('Sin errores de JavaScript', errs.length === 0, errs);
  for (const r of results) console.log(r.ok ? '✓' : '✗', r.name, r.ok ? '' : r.extra || '');
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);
})();
