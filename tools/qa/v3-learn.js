// Bloque 8 (1ª parte): ventana «Aprende» de la v3 frente a la app actual (escritorio e iPhone 13).
//  · Camino: elegir nivel, «Cambiar nivel», paso bloqueado, abrir una lección desde el camino.
//  · Teoría: lista y lecciones (texto, mástil SVG, botones), tocar el mástil, «Escuchar…», progresiones,
//    pregunta (fallo y acierto), «Siguiente», «Terminar»: misma pantalla, mismos avisos y las mismas notas.
//  · Oído: tres modos, «Empezar», «Repetir», «Más despacio», 5 aciertos seguidos (supera el paso del camino),
//    un fallo; con el mismo azar las dos apps hacen las mismas preguntas. Al final, lo guardado es idéntico.
//  · Ejercicio con micrófono (simulado): una nota (Sol) y un acorde (Do) completan la lección igual.
//  · Insignia «Teoría básica» al completar las 9 lecciones.
//  · Navegación: cabecera, barra inferior, «Útiles → Entrenador de oído», ?vista=aprende-ear, «Atrás», X,
//    Escape y pulsar fuera; «Arpegios» abre el diccionario; «Ritmos» se queda en la v3; los pasos de juegos abren la app actual.
// Uso: (cd app && npm run build) && node tools/qa/v3-learn.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-learn-'));
const ORIGIN = 'https://app.local';
const BLANK = `${ORIGIN}/Trasteo/v3/vacio`;

function wav(freqs, name) {
  const sr = 48000, n = sr * 6, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr; let v = 0;
    for (const f of freqs) v += 0.3 * Math.sin(2 * Math.PI * f * t) + 0.12 * Math.sin(2 * Math.PI * 2 * f * t);
    buf.writeInt16LE(Math.round((v / freqs.length) * 32767 * 0.9), 44 + i * 2);
  }
  const f = path.join(DIR, name + '.wav'); fs.writeFileSync(f, buf); return f;
}

const AUDIO_SPY = () => {
  window.__osc = []; window.__trasteoGuitar = [];
  const orig = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () {
    const o = orig.call(this); const ctx = this; let logged = false;
    const set = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (v, when) => { if (!logged) { logged = true; window.__osc.push({ f: Math.round(v * 100) / 100, t: when - ctx.currentTime, type: o.type }); } return set(v, when); };
    return o;
  };
  // Azar con semilla: las dos apps hacen la misma pregunta de oído.
  let s = 1;
  window.__seed = (n) => { s = n >>> 0; };
  Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
const mulberry = (n) => { let s = n >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pickIdx = (seed, len) => Math.floor(mulberry(seed)() * len);
// Notas que suenan, ordenadas por momento (los acordes de una progresión llegan con setTimeout).
// Las notas de la v3 suenan con la guitarra acústica (guitar.ts), que las apunta en __trasteoGuitar: cuentan como
// las del oscilador de la app clásica (mismo tono y momento).
const takeOsc = (page) => page.evaluate(() => {
  const g = (window.__trasteoGuitar || []).map((x) => ({ f: Math.round(x.f * 100) / 100, t: x.t, type: 'triangle' }));
  const all = [...window.__osc, ...g].sort((a, b) => a.t - b.t);
  window.__osc = []; window.__trasteoGuitar = []; return all.map((x) => `${x.type}:${x.f}@${x.t.toFixed(2)}`);
});
const settleOsc = async (page) => { let n = -1; for (let t = 0; t < 4000; t += 200) { const k = await page.evaluate(() => window.__osc.length + (window.__trasteoGuitar || []).length); if (k === n) return; n = k; await page.waitForTimeout(200); } };
// Mismas notas (cada una con su pareja: mismo tono y ±30 ms), sin importar el orden de las que suenan a la vez.
const sameOsc = (a, b) => {
  if (a.length !== b.length) return false;
  const used = new Array(b.length).fill(false);
  return a.every((x) => { const [p, t] = x.split('@'); const j = b.findIndex((y, k) => { if (used[k]) return false; const [q, u] = y.split('@'); return p === q && Math.abs(Number(t) - Number(u)) <= 0.03; }); if (j < 0) return false; used[j] = true; return true; });
};

const legacyBoot = async (page, q = '?vista=aprende') => {
  await page.goto(`${ORIGIN}/Trasteo/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page, q = '?vista=aprende') => { await page.goto(`${ORIGIN}/Trasteo/v3/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(900); };

const snap = (page) => page.evaluate(() => {
  const sp = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const ns = (s) => String(s || '').replace(/\s+/g, '');
  const m = document.getElementById('lessons-modal');
  const toastEl = document.getElementById('toast-msg');
  const toast = toastEl && !toastEl.classList.contains('hidden') ? sp(toastEl.textContent) : null;
  if (!m || m.classList.contains('hidden')) return { open: false, toast };
  const body = document.getElementById('lessons-body');
  const svg = body.querySelector('svg');
  return {
    open: true, toast,
    title: sp(document.getElementById('lessons-title').textContent),
    tabs: [...document.querySelectorAll('#learn-tabs button')].map((b) => [ns(b.textContent), sp(b.className)]),
    // En minúsculas: la app actual no carga Tailwind en esta prueba (sin «uppercase»).
    text: ns(body.innerText).toLowerCase(),
    buttons: [...body.querySelectorAll('button')].map((b) => [ns(b.textContent), sp(b.className)]),
    boxes: [...body.querySelectorAll('div.rounded-2xl, div.h-full')].map((d) => [sp(d.className), d.getAttribute('style')?.replace(/\s/g, '') ?? null]),
    svg: svg ? svg.outerHTML.replace(/ (onclick|data-s|data-f)="[^"]*"/g, '') : null,
    status: sp(document.getElementById('lesson-mic-status')?.textContent),
    feedback: sp(document.getElementById('lesson-quiz-feedback')?.textContent),
  };
});
const diff = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const node = (page, i) => page.locator('#lessons-body .relative.pl-6 > button').nth(i).click();
const boardClick = (page, i) => page.evaluate((k) => { [...document.querySelectorAll('#lessons-body svg [onclick], #lessons-body svg [data-s]')][k].dispatchEvent(new MouseEvent('click', { bubbles: true })); }, i);
const bodyBtn = (page, text) => page.locator('#lessons-body button', { hasText: text }).first().click();

async function script(page) {
  const out = [];
  const step = async (name, fn, wait = 150) => { await fn(); await page.waitForTimeout(wait); if (/escuchar|toca|repetir|despacio|: pregunta/i.test(name)) await settleOsc(page); out.push({ name, s: await snap(page), osc: await takeOsc(page) }); };
  await takeOsc(page);
  await step('inicio: ¿cuál es tu nivel?', async () => {});
  await step('nivel 2', () => page.locator('#lessons-body button').nth(1).click());
  await step('cambiar nivel', () => bodyBtn(page, 'Cambiar nivel'));
  await step('nivel 1', () => page.locator('#lessons-body button').nth(0).click());
  await step('paso bloqueado', () => node(page, 3));
  await step('lección desde el camino', () => node(page, 0), 300);
  await step('toca el mástil', () => boardClick(page, 7));
  await step('toca una marca', () => boardClick(page, 40));
  await step('abre la pregunta', () => page.locator('#lessons-body summary').click());
  await step('respuesta mal', () => page.locator('.lesson-opt').nth(0).click());
  await step('respuesta bien', () => page.locator('.lesson-opt').nth(1).click());
  await step('siguiente', () => bodyBtn(page, 'Siguiente'));
  await step('anterior', () => bodyBtn(page, 'Anterior'));
  await step('todas las lecciones', () => bodyBtn(page, 'Todas las lecciones'));
  for (const i of [3, 4, 5, 6, 7, 8]) {
    await step(`lección ${i + 1}`, () => page.locator('#lessons-body > button').nth(i).click());
    const n = await page.locator('#lessons-body button:has(.fa-volume-high), #lessons-body button:has(.fa-play)').count();
    for (let k = 0; k < n; k++) await step(`lección ${i + 1} · escuchar ${k + 1}`, () => page.locator('#lessons-body button:has(.fa-volume-high), #lessons-body button:has(.fa-play)').nth(k).click(), 3600);
    if (i < 8) await step(`lección ${i + 1} · volver`, () => bodyBtn(page, 'Todas las lecciones'));
  }
  await step('terminar', () => bodyBtn(page, 'Terminar'));
  await step('pestaña oído', () => page.click('#learn-tab-ear'));
  const len = 4;
  for (let n = 1; n <= 6; n++) {
    await page.evaluate((x) => window.__seed(x), n);
    await step(`oído ${n}: pregunta`, () => page.locator('#lessons-body button', { hasText: n === 1 ? 'Empezar' : 'Siguiente' }).last().click(), 2200);
    await step(`oído ${n}: acierto`, () => page.locator('#lessons-body .grid button').nth(pickIdx(n, len)).click());
  }
  await page.evaluate(() => window.__seed(7));
  await step('oído 7: pregunta', () => bodyBtn(page, 'Siguiente'), 2200);
  await step('oído 7: fallo', () => page.locator('#lessons-body .grid button').nth((pickIdx(7, len) + 1) % len).click());
  await step('modo acordes', () => bodyBtn(page, 'Tipos de acorde'));
  await page.evaluate(() => window.__seed(21));
  await step('acordes: pregunta', () => bodyBtn(page, 'Empezar'), 2200);
  await step('acordes: más despacio', () => bodyBtn(page, 'Más despacio'), 2500);
  await step('acordes: repetir', () => bodyBtn(page, 'Repetir'), 2500);
  await step('acordes: acierto', () => page.locator('#lessons-body .grid button').nth(pickIdx(21, 2)).click());
  await step('modo grados', () => bodyBtn(page, 'Notas en la tonalidad'));
  await page.evaluate(() => window.__seed(33));
  await step('grados: pregunta', () => bodyBtn(page, 'Empezar'), 4000);
  await step('grados: respuesta', () => page.locator('#lessons-body .grid button').nth(1).click());
  await step('camino tras el oído', () => page.click('#learn-tab-path'));
  const saved = await page.evaluate(() => {
    const sc = JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}');
    for (const k of Object.keys(sc.lessons || {})) delete sc.lessons[k].at;
    // Lo que no es de Aprende: la rutina del día (bloque 9) y los minutos de uso (cuentan por reloj, no por pasos).
    const usage = { joined: !!sc.joinedAt, minutes: sc.minutes || 0 };
    delete sc.weekly; delete sc.routine; delete sc.joinedAt; delete sc.minutes;
    for (const d of Object.values(sc.history || {})) delete d.min;
    return { scores: sc, ear: localStorage.getItem('trasteo_ear_v1'), usage };
  });
  return { out, saved };
}

// Estado inicial: ajustes y la racha de hoy ya contada (su aviso de bienvenida se prueba en v3-requests.js).
const prepare = (page, prefs) => page.evaluate((p) => {
  localStorage.clear(); localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p));
  const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: k }));
}, prefs);
async function compare(label, page, prefs) {
  await page.goto(BLANK); await prepare(page, prefs);
  await legacyBoot(page); const L = await script(page);
  await page.goto(BLANK); await prepare(page, prefs);
  await v3Boot(page); const V = await script(page);
  for (const x of [L, V]) { x.usage = x.saved.usage; delete x.saved.usage; }
  const bad = L.out.map((l, i) => ({ step: l.name, keys: diff(l.s, V.out[i].s), osc: !sameOsc(l.osc, V.out[i].osc) ? { L: l.osc.slice(0, 8), V: V.out[i].osc.slice(0, 8) } : null }))
    .filter((x) => x.keys.length || x.osc);
  const nSound = L.out.reduce((n, l) => n + l.osc.length, 0);
  return { L, V, bad, nSound };
}

(async () => {
  const VIEWS = [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]];
  const errs = [];
  const watch = (page, label) => {
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${label}: ${m.text().slice(0, 160)}`); });
  };
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of VIEWS) try {
    const mobile = label === 'mobile';
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(AUDIO_SPY);
    const page = await ctx.newPage(); watch(page, label);
    await routes(page, SONGS);
    const isOpen = () => page.evaluate(() => !!document.getElementById('lessons-modal') && !document.getElementById('lessons-modal').classList.contains('hidden'));
    const title = () => page.evaluate(() => document.getElementById('lessons-title')?.textContent);

    // ---------- Misma pantalla, mismo sonido, mismos datos ----------
    for (const [variant, prefs] of [['ámbar', {}], ['violeta, oscuro, zurdos y Do Re Mi', { accentTheme: 'violet', darkMode: true, leftHanded: true, notation: 'latin' }]].slice(0, process.env.ONLY ? 1 : 2)) {
      const { L, V, bad, nSound } = await compare(label, page, prefs);
      check(`${label} · ${variant}: ${L.out.length} pasos con la misma pantalla, los mismos avisos y las mismas ${nSound} notas que la app actual`, bad.length === 0 && nSound > 80,
        bad.slice(0, 3).map((x) => ({ ...x, sample: x.keys.length ? { L: JSON.stringify(L.out.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 700), V: JSON.stringify(V.out.find((v) => v.name === x.step).s[x.keys[0]]).slice(0, 700) } : null })));
      check(`${label} · ${variant}: lo guardado (lecciones, camino, historial, mejor racha de oído) es idéntico`, JSON.stringify(L.saved) === JSON.stringify(V.saved), { L: L.saved, V: V.saved });
      check(`${label} · ${variant}: la v3 cuenta los minutos de uso y la fecha de alta, como la actual`, V.usage.joined && L.usage.joined && V.usage.minutes >= 1 && L.usage.minutes >= 1, { L: L.usage, V: V.usage });
      if (variant === 'ámbar') {
        if (process.env.ONLY) bad.forEach((x) => console.log(x.step, x.keys, x.keys.map((k) => [JSON.stringify(L.out.find((l) => l.name === x.step).s[k]).slice(0, 900), JSON.stringify(V.out.find((l) => l.name === x.step).s[k]).slice(0, 900)])));
        const v = (n) => V.out.find((x) => x.name === n).s;
        check(`${label}: avisos esperados (bloqueado, lección completada, camino superado)`,
          v('paso bloqueado').toast === 'Completa antes los pasos anteriores' && v('respuesta bien').toast === '✅ Lección completada (1/9)' && /Camino: «Oído: primeros intervalos» superado|Reto semanal/.test(v('oído 6: pregunta').toast || ''),
          [v('paso bloqueado').toast, v('respuesta bien').toast, v('oído 6: pregunta').toast]);
        check(`${label}: tras 5 aciertos el paso «Oído: primeros intervalos» queda superado`, V.saved.scores.pathDone && 'ear:intervals' in V.saved.scores.pathDone, V.saved.scores.pathDone);
      }
    }

    if (process.env.ONLY) { await ctx.close(); break; }
    // ---------- Insignia al completar las 9 lecciones ----------
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK);
      await page.evaluate(() => { localStorage.clear(); const l = {}; ['notas', 'cuerdas', 'octavas', 'intervalos', 'acordes', 'tonalidad', 'progresiones', 'cejilla'].forEach((k) => { l[k] = { at: '2026-01-01T00:00:00.000Z', how: 'quiz' }; }); localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lessons: l })); });
      if (app === 'legacy') await legacyBoot(page, '?vista=aprende-theory'); else await v3Boot(page, '?vista=aprende-theory');
      await page.locator('#lessons-body > button').nth(8).click(); await page.waitForTimeout(150);
      await page.locator('#lessons-body summary').click();
      const ans = await page.evaluate(() => 0);
      for (let k = 0; k < 3; k++) { await page.locator('.lesson-opt').nth(k).click(); await page.waitForTimeout(80); if (/Correct|Correcto/.test(await page.locator('#lesson-quiz-feedback').textContent())) break; }
      const toast = await page.evaluate(() => document.getElementById('toast-msg')?.textContent?.trim());
      await page.waitForTimeout(1800);
      const badge = await page.evaluate(() => { const o = document.getElementById('badge-unlock-overlay'); return o && o.classList.contains('badge-ov') ? [o.querySelector('.badge-kicker').textContent, o.querySelector('.badge-name').textContent, o.querySelector('.badge-desc').textContent, o.querySelector('.badge-btn').textContent] : null; });
      if (app === 'legacy') page.__legacyBadge = { toast, badge, ans }; else check(`${label}: al completar las 9 lecciones, el mismo aviso y la insignia «Teoría básica» que la app actual`,
        JSON.stringify({ toast, badge }) === JSON.stringify({ toast: page.__legacyBadge.toast, badge: page.__legacyBadge.badge }) && badge && badge[1] === 'Teoría básica', { L: page.__legacyBadge, V: { toast, badge } });
      await page.mouse.click(10, 10); await page.waitForTimeout(400);
    }

    // ---------- Navegación ----------
    await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
    await v3Boot(page, '');
    if (mobile) await page.click('#bottom-nav [data-bn="learn"]'); else await page.click('#lessons-header-btn');
    await page.waitForTimeout(300);
    check(`${label}: ${mobile ? 'la barra inferior «Aprende»' : 'el botón de la cabecera'} abre Aprende de la v3 en «Tu camino»`, await isOpen() && await title() === 'Tu camino' && page.url().includes('/Trasteo/v3/?vista=aprende-path'), page.url());
    await page.goBack(); await page.waitForTimeout(300);
    check(`${label}: «Atrás» la cierra y la dirección vuelve a la de inicio`, !(await isOpen()) && page.url().endsWith('/Trasteo/v3/'), page.url());
    if (mobile) {
      await page.click('#bottom-nav [data-bn="games"]'); await page.waitForTimeout(300);
      await page.locator('#bn-sheet button', { hasText: 'Entrenador de oído' }).click(); await page.waitForTimeout(300);
      check(`${label}: «Útiles → Entrenador de oído» abre la pestaña Oído`, await isOpen() && await title() === 'Entrenador de oído', await title());
    } else { await page.click('#lessons-header-btn'); await page.waitForTimeout(200); }
    await page.click('#lessons-modal button[aria-label="Cerrar"]'); await page.waitForTimeout(200);
    const closedX = !(await isOpen());
    await page.click(mobile ? '#bottom-nav [data-bn="learn"]' : '#lessons-header-btn'); await page.waitForTimeout(200);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const closedEsc = !(await isOpen());
    await page.click(mobile ? '#bottom-nav [data-bn="learn"]' : '#lessons-header-btn'); await page.waitForTimeout(200);
    await page.mouse.click(4, 4); await page.waitForTimeout(200);
    const closedOut = !(await isOpen());
    check(`${label}: se cierra con la X, con Escape y pulsando fuera`, closedX && closedEsc && closedOut, { closedX, closedEsc, closedOut });

    await v3Boot(page, '?vista=aprende-ear');
    check(`${label}: ?vista=aprende-ear abre la v3 en la pestaña Oído`, await isOpen() && await title() === 'Entrenador de oído' && page.url().includes('?vista=aprende-ear'), page.url());
    if (mobile) check(`${label}: con Aprende abierta, la barra inferior marca «Aprende»`, await page.evaluate(() => document.querySelector('#bottom-nav [aria-current="page"]')?.getAttribute('data-bn')) === 'learn');
    await page.click('#learn-tab-arpeggios'); await page.waitForTimeout(300);
    const arp = await page.evaluate(() => ({ dict: !!document.getElementById('explorer-arpeggios-panel'), lessons: !!document.getElementById('lessons-modal') }));
    check(`${label}: «Arpegios» cierra Aprende y abre el diccionario en Arpegios (como la actual)`, arp.dict && !arp.lessons, arp);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    await v3Boot(page, '?vista=aprende-theory');
    await page.click('#learn-tab-rhythms'); await page.waitForTimeout(300);
    check(`${label}: «Ritmos» abre esa pestaña en la v3 (bloque 8, 2ª parte)`, page.url().includes('/Trasteo/v3/') && await title() === 'Ritmos', [page.url(), await title()]);

    await page.goto(BLANK);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('trasteo_scores_v1', JSON.stringify({ pathLevelAsked: true, pathStart: 0, lessons: { cuerdas: { at: 'x', how: 'quiz' }, notas: { at: 'x', how: 'quiz' } } })); });
    await v3Boot(page, '?vista=aprende');
    await node(page, 2); await page.waitForTimeout(2800);
    const game = await page.evaluate(() => ({ url: location.href, cube: !document.getElementById('view-rhythm-cube')?.classList.contains('hidden'), toast: document.getElementById('toast-msg')?.textContent }));
    check(`${label}: el paso «Llevar el pulso» abre el juego Salto en la app actual, con su meta`, game.cube && /Meta: termina con al menos un 70%/.test(game.toast || ''), game);
    await ctx.close();
  } catch (e) { check(`${label}: la prueba terminó sin fallar`, false, String(e).slice(0, 400)); }

  // ---------- Ejercicio con micrófono (micrófono simulado) ----------
  if (!process.env.ONLY) for (const [what, freqs, lesson, target] of [['una nota (Sol)', [196], 0, 'notas'], ['un acorde (Do)', [130.81, 164.81, 196, 261.63], 4, 'acordes']]) {
    const mb = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav(freqs, target)}`, '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await mb.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block', permissions: ['microphone'] });
    const page = await ctx.newPage(); watch(page, 'mic'); await routes(page, SONGS);
    const res = {};
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
      if (app === 'legacy') await legacyBoot(page, '?vista=aprende-theory'); else await v3Boot(page, '?vista=aprende-theory');
      await page.locator('#lessons-body > button').nth(lesson).click(); await page.waitForTimeout(150);
      await page.click('#lesson-mic-btn');
      let status = '';
      for (let k = 0; k < 40 && !/Perfecto/.test(status); k++) { await page.waitForTimeout(150); status = (await page.textContent('#lesson-mic-status')).trim(); }
      res[app] = await page.evaluate((id) => ({ status: document.getElementById('lesson-mic-status').textContent.trim(), btn: document.getElementById('lesson-mic-btn').textContent.trim(), toast: document.getElementById('toast-msg')?.textContent.trim(), how: (JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}').lessons || {})[id]?.how }), target);
    }
    check(`micrófono: ${what} completa la lección igual que la app actual`, JSON.stringify(res.legacy) === JSON.stringify(res.v3) && res.v3.how === 'mic' && /Perfecto/.test(res.v3.status), res);
    await mb.close();
  }
  await b.close();

  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 2400)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas · ${DIR}`);
  process.exit(bad.length ? 1 : 0);
})();
