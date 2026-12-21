// Bloque 8 (2ª parte): «Ritmos», «Cambios en un minuto» y el recordatorio diario de la v3 frente a la app
// actual (escritorio e iPhone 13).
//  · Ritmos: los 6 estilos, mismas tarjetas, rejillas y manos; «Escuchar» toca las mismas notas y golpes, ilumina
//    las mismas casillas y mueve la mano igual; cambiar de pestaña para la demostración; «Practicar (Salto)» y
//    «Tocar (Mástil)» abren esos juegos en la app actual con el ritmo elegido.
//  · Cambios (modo Toque, con reloj simulado): pareja, cuenta atrás con sus clics, contador, minuto completo,
//    récord, «Otra vez», cancelar; misma pantalla, mismos avisos y lo mismo guardado.
//  · Cambios con micrófono simulado (Do y Sol alternando): las dos apps cuentan los cambios; sin micrófono, las
//    dos pasan al modo Toque con el mismo aviso.
//  · Recordatorio diario en Ajustes: activar, hora, desactivar; mismos avisos y lo mismo guardado (también la
//    copia para el service worker).
// Uso: (cd app && npm run build) && node tools/qa/v3-rhythms.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-rhythms-'));
const ORIGIN = 'https://app.local';
const BLANK = `${ORIGIN}/Trasteo/v3/vacio`;

// Do y Sol alternando cada 1,5 s (el archivo se repite en bucle).
function wavChords(name) {
  const sr = 48000, seg = 1.5, chords = [[130.81, 164.81, 196, 261.63, 329.63], [98, 123.47, 146.83, 196, 246.94, 392]];
  const n = sr * seg * 4, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr, k = Math.floor(t / seg) % 2, tl = t % seg; let v = 0;
    const env = Math.min(1, tl / 0.01) * Math.exp(-tl * 1.2);
    for (const f of chords[k]) v += 0.3 * Math.sin(2 * Math.PI * f * t) + 0.1 * Math.sin(2 * Math.PI * 2 * f * t);
    buf.writeInt16LE(Math.round((v / chords[k].length) * env * 32767 * 0.9), 44 + i * 2);
  }
  const f = path.join(DIR, name + '.wav'); fs.writeFileSync(f, buf); return f;
}

const AUDIO_SPY = () => {
  window.__osc = []; window.__drums = 0; window.__trasteoGuitar = [];
  const orig = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () {
    const o = orig.call(this); const ctx = this; let logged = false;
    const set = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (v, when) => { if (!logged) { logged = true; window.__osc.push({ f: Math.round(v * 100) / 100, t: when - ctx.currentTime, type: o.type }); } return set(v, when); };
    // lpClick usa frequency.value
    const desc = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
    Object.defineProperty(o.frequency, 'value', { get() { return desc.get.call(this); }, set(v) { if (!logged) { logged = true; window.__osc.push({ f: Math.round(v * 100) / 100, t: 0, type: o.type }); } desc.set.call(this, v); } });
    return o;
  };
  const origBuf = BaseAudioContext.prototype.createBufferSource;
  BaseAudioContext.prototype.createBufferSource = function () {
    const s = origBuf.call(this); const ctx = this; const st = s.start.bind(s);
    s.start = (when, ...r) => {
      // La v3 toca las cuerdas de «Ritmos» con una cuerda pulsada (búfer de 1,6 s): se mide su tono real por
      // autocorrelación del sonido. El ruido de la percusión (búfer de 0,5 s) sigue apuntándose como «ruido».
      const b = s.buffer; let rec = { f: 'ruido', type: 'noise' };
      if (b && b.duration > 10) return st(when, ...r); // muestras de guitarra: se apuntan en __trasteoGuitar
      if (b && b.duration > 1) {
        const x = b.getChannelData(0), sr = b.sampleRate; let best = -1, lag0 = 0;
        for (let lag = Math.floor(sr / 1400); lag < Math.floor(sr / 30); lag++) { let acc = 0; for (let n = 1000; n < 5000; n++) acc += x[n] * x[n + lag]; if (acc > best) { best = acc; lag0 = lag; } }
        rec = { f: Math.round(sr / lag0 * 100) / 100, type: 'cuerda' };
      }
      window.__osc.push({ ...rec, t: (when || 0) - ctx.currentTime }); return st(when, ...r);
    };
    return s;
  };
};
// La guitarra de la v3 (muestras reales o síntesis) apunta cada nota que toca (tono y momento) en __trasteoGuitar.
const takeOsc = (page) => page.evaluate(() => {
  const g = (window.__trasteoGuitar || []).map((x) => ({ f: Math.round(x.f * 100) / 100, t: x.t, type: 'cuerda' }));
  const o = [...window.__osc, ...g].map((x) => `${x.type}:${x.f}@${x.t.toFixed(2)}`);
  window.__osc = []; window.__trasteoGuitar = []; return o;
});
const takeGuitar = (page) => page.evaluate(() => window.__trasteoGuitar.slice());
// Espera a que lo programado deje de crecer (la v3 espera a las muestras la primera vez).
const settleOsc = async (page, ms = 6000) => { let n = -1; for (let t = 0; t < ms; t += 250) { const k = await page.evaluate(() => window.__osc.length + (window.__trasteoGuitar || []).length); if (k > 0 && k === n) return; n = k; await page.waitForTimeout(250); } };
const sameTone = (p, q) => p === q || (() => { const [k1, f1] = p.split(':'), [k2, f2] = q.split(':'); return [k1, k2].sort().join() === 'cuerda,triangle' && Math.abs(f1 / f2 - 1) < 0.02; })();
// Mismas notas y golpes (cada uno con su pareja: mismo tono y ±30 ms), sin importar el orden en que se programan.
const sameOsc = (a, b) => {
  if (a.length !== b.length) return false;
  const used = new Array(b.length).fill(false);
  return a.every((x) => { const [p, t] = x.split('@'); const j = b.findIndex((y, k) => { if (used[k]) return false; const [q, u] = y.split('@'); return sameTone(p, q) && Math.abs(Number(t) - Number(u)) <= 0.03; }); if (j < 0) return false; used[j] = true; return true; });
};

const legacyBoot = async (page, q) => {
  await page.goto(`${ORIGIN}/Trasteo/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => { document.getElementById('trasteo-intro-overlay')?.remove(); document.getElementById('intro-overlay')?.remove(); });
};
const v3Boot = async (page, q) => { await page.goto(`${ORIGIN}/Trasteo/v3/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(900); };
const boot = (app, page, q) => (app === 'legacy' ? legacyBoot(page, q) : v3Boot(page, q));

const snap = (page) => page.evaluate(() => {
  const sp = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const ns = (s) => String(s || '').replace(/\s+/g, '');
  const m = document.getElementById('lessons-modal');
  const toastEl = document.getElementById('toast-msg');
  const toast = toastEl && !toastEl.classList.contains('hidden') ? sp(toastEl.textContent) : null;
  if (!m || m.classList.contains('hidden')) return { open: false, toast };
  // Lo que solo tiene la v3 (desplegable de estilos, «Normal / Lento», progresiones recomendadas y los 8 ritmos
  // nuevos) se compara en v3-rhythms-extra.js; aquí se quita, igual que la fila de estilos de la app actual.
  const body = document.getElementById('lessons-body').cloneNode(true);
  const V3_ONLY = ['funkscratch', 'funkdisco', 'funkminor', 'funkonechord', 'onedrop', 'doubleskank', 'rocksteady', 'soul'];
  body.querySelectorAll('[data-progs], [data-speed-toggle], label:has(#rhy-cat-select)').forEach((e) => e.remove());
  V3_ONLY.forEach((id) => body.querySelector(`[data-rhythm="${id}"]`)?.remove());
  [...body.children].filter((d) => d.matches('div.flex') && d.querySelector('button i.fa-fan')).forEach((e) => e.remove());
  body.querySelectorAll('button').forEach((b) => { if (/Escuchar|Parar/.test(b.textContent)) b.className = 'escuchar'; });
  body.querySelectorAll('div.shrink-0').forEach((d) => { if (d.querySelector('button.escuchar') && d.children.length === 1) d.replaceWith(d.firstElementChild); });
  return {
    open: true, toast,
    title: sp(document.getElementById('lessons-title').textContent),
    tabs: [...document.querySelectorAll('#learn-tabs button')].map((b) => [ns(b.textContent), sp(b.className)]),
    text: ns(body.textContent).toLowerCase(),
    buttons: [...body.querySelectorAll('button')].map((b) => [ns(b.textContent), sp(b.className)]),
    boxes: [...body.querySelectorAll('div[class*="rounded"], div.flex, div.grid')].map((d) => [sp(d.className), d.getAttribute('style')?.replace(/\s/g, '') ?? null]),
    grids: [...body.querySelectorAll('[id^="rhy-grid-"]')].map((g) => g.outerHTML.replace(/\s+/g, ' ')),
    svgs: [...body.querySelectorAll('svg')].map((s) => s.outerHTML.replace(/\s+/g, ' ').replace(/ style="[^"]*"/g, '')),
  };
});
const diff = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const bodyBtn = (page, text) => page.locator('#lessons-body button', { hasText: text }).first().click();
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const prepare = (page, prefs = {}) => page.evaluate(([p, k]) => {
  localStorage.clear(); localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p));
  localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: k }));
}, [prefs, today()]);

// Graba las casillas que se iluminan y lo que dice la mano durante la demostración.
const WATCH_DEMO = (id) => {
  window.__live = []; window.__hand = [];
  const grid = document.getElementById('rhy-grid-' + id);
  new MutationObserver(() => { const k = [...grid.querySelectorAll('.rhy-step')].findIndex((e) => e.classList.contains('rhy-step-live')); if (k >= 0 && window.__live[window.__live.length - 1] !== k) window.__live.push(k); }).observe(grid, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const lbl = document.getElementById('hand-label-' + id);
  new MutationObserver(() => window.__hand.push(lbl.textContent)).observe(lbl, { childList: true, characterData: true, subtree: true });
};

// Estilo i: en la app actual, la fila de botones; en la v3, el desplegable.
const selectCat = async (page, app, i) => {
  if (app === 'v3') { const v = await page.locator('#rhy-cat-select option').nth(i).getAttribute('value'); await page.selectOption('#rhy-cat-select', v); }
  else await page.locator('#lessons-body > div.flex button').nth(i).click();
};
const catCount = (page, app) => (app === 'v3' ? page.locator('#rhy-cat-select option').count() : page.locator('#lessons-body > div.flex button').count());
async function rhythmsScript(page, app) {
  const out = [];
  const step = async (name, fn, wait = 150) => { await fn(); await page.waitForTimeout(wait); out.push({ name, s: await snap(page), osc: await takeOsc(page) }); };
  await takeOsc(page);
  await step('ritmos: inicio', async () => {});
  const cats = await catCount(page, app);
  for (let i = 0; i < cats; i++) await step(`estilo ${i + 1}`, () => selectCat(page, app, i));
  // Demostración de dos ritmos con mano (flamenco y pop) y con dedos (técnica)
  const demos = {};
  for (const [ci, id] of [[0, 'rumba'], [2, 'universal'], [5, 'alzapua']]) {
    await selectCat(page, app, ci); await page.waitForTimeout(100);
    await takeOsc(page);
    await page.evaluate(WATCH_DEMO, id);
    const card = page.locator(`#lessons-body > div:has(#rhy-grid-${id})`);
    await card.locator('button', { hasText: 'Escuchar' }).click();
    await settleOsc(page);
    const guitar = app === 'v3' ? await takeGuitar(page) : [];
    const osc = await takeOsc(page);
    await page.waitForTimeout(12000);
    demos[id] = { osc, guitar, live: await page.evaluate(() => window.__live), hand: await page.evaluate(() => window.__hand), after: await page.evaluate(() => document.querySelectorAll('.rhy-step-live').length) };
  }
  // Cambiar de pestaña a mitad de la demostración la para
  await selectCat(page, app, 0); await page.waitForTimeout(100);
  await page.locator('#lessons-body > div:has(#rhy-grid-rumba) button', { hasText: 'Escuchar' }).click(); await page.waitForTimeout(700);
  await page.click('#learn-tab-theory'); await page.waitForTimeout(100);
  const lit = await page.evaluate(() => document.querySelectorAll('.rhy-step-live').length);
  await page.click('#learn-tab-rhythms'); await page.waitForTimeout(1500);
  const litBack = await page.evaluate(() => document.querySelectorAll('.rhy-step-live').length);
  const style = await page.evaluate(() => (document.querySelector('#lessons-body > div.flex button.bg-amber-600')?.textContent ?? document.querySelector('#rhy-cat-select')?.selectedOptions[0]?.textContent ?? '').replace(/\s*\(\d+\)$/, '').trim());
  return { out, demos, stop: { lit, litBack, style }, app };
}

async function changesScript(page) {
  const out = [];
  const step = async (name, fn, ms = 0) => { await fn(); if (ms) await page.clock.runFor(ms); await page.waitForTimeout(60); out.push({ name, s: await snap(page), osc: await takeOsc(page) }); };
  await takeOsc(page);
  await step('cambios: inicio', async () => {});
  await step('pareja 4', () => page.locator('#lessons-body > div.flex.overflow-x-auto button').nth(3).click());
  await step('modo toque', () => bodyBtn(page, 'Toque'));
  await step('empezar', () => bodyBtn(page, 'Empezar 1 minuto'), 300);
  await step('cuenta 2', async () => {}, 1000);
  await step('cuenta 1', async () => {}, 1000);
  await step('en marcha', async () => {}, 1000);
  for (let k = 1; k <= 7; k++) await step(`cambio ${k}`, () => bodyBtn(page, '¡Cambio!'), k === 3 ? 10000 : 400);
  await step('fin del minuto', async () => {}, 47800);
  await step('aviso de récord', async () => {}, 400);
  await step('otra vez', () => bodyBtn(page, 'Otra vez'), 3300);
  for (let k = 1; k <= 3; k++) await step(`otra · cambio ${k}`, () => bodyBtn(page, '¡Cambio!'), 300);
  await step('otra · fin', async () => {}, 61000);
  await step('pareja 1 y cancelar', async () => { await page.locator('#lessons-body > div.flex.overflow-x-auto button').nth(0).click(); await bodyBtn(page, 'Empezar 1 minuto'); }, 3300);
  await step('cancelar', () => bodyBtn(page, 'Cancelar'), 61000);
  await step('vuelve a la pareja 4', () => page.locator('#lessons-body > div.flex.overflow-x-auto button').nth(3).click());
  await step('a Oído a mitad del minuto', async () => { await bodyBtn(page, 'Empezar 1 minuto'); await page.clock.runFor(5000); await page.click('#learn-tab-ear'); }, 61000);
  await step('vuelve a Cambios', () => page.click('#learn-tab-changes'));
  const saved = await page.evaluate(() => { const sc = JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'); return { changes: sc.changes, routine: sc.routine, min: Object.values(sc.history || {}).map((d) => d.min) }; });
  return { out, saved };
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
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block', permissions: ['notifications'] });
    await ctx.addInitScript(AUDIO_SPY);
    // Con los service workers bloqueados en la prueba, «ready» nunca llegaría: se simula el registro de la app
    // (scope /Trasteo/) para ver que las dos apps piden el aviso en segundo plano.
    await ctx.addInitScript(() => {
      window.__periodic = [];
      const reg = { periodicSync: { register: (tag, o) => { window.__periodic.push([tag, o.minInterval]); return Promise.resolve(); } } };
      try { Object.defineProperty(navigator.serviceWorker, 'ready', { get: () => Promise.resolve(reg) }); } catch (e) { /* sin service worker */ }
    });
    const page = await ctx.newPage(); watch(page, label);
    await routes(page, SONGS);

    // ---------- Ritmos ----------
    for (const [variant, prefs] of [['ámbar', {}], ['violeta, oscuro, zurdos y Do Re Mi', { accentTheme: 'violet', darkMode: true, leftHanded: true, notation: 'latin' }]]) {
      const R = {};
      for (const app of ['legacy', 'v3']) { await page.goto(BLANK); await prepare(page, prefs); await boot(app, page, '?vista=aprende-rhythms'); R[app] = await rhythmsScript(page, app); }
      const bad = R.legacy.out.map((l, i) => ({ step: l.name, keys: diff(l.s, R.v3.out[i].s), osc: !sameOsc(l.osc, R.v3.out[i].osc) })).filter((x) => x.keys.length || x.osc);
      check(`${label} · ${variant}: Ritmos, ${R.legacy.out.length} pantallas (los 6 estilos) iguales a la app actual`, bad.length === 0 && R.legacy.out.length === 7,
        bad.slice(0, 2).map((x) => ({ ...x, L: x.keys[0] && JSON.stringify(R.legacy.out.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 600), V: x.keys[0] && JSON.stringify(R.v3.out.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 600) })));
      for (const id of Object.keys(R.legacy.demos)) {
        const L = R.legacy.demos[id], V = R.v3.demos[id];
        check(`${label} · ${variant}: «Escuchar» ${id}: las mismas ${L.osc.length} notas y golpes, las mismas casillas iluminadas y la misma mano`,
          sameOsc(L.osc, V.osc) && L.osc.length > 20 && JSON.stringify(L.live) === JSON.stringify(V.live) && L.live.length > 4 && JSON.stringify(L.hand) === JSON.stringify(V.hand) && V.after === 0,
          { L: { n: L.osc.length, live: L.live.slice(0, 20), hand: L.hand.slice(0, 12), after: L.after, osc: L.osc.slice(0, 6) }, V: { n: V.osc.length, live: V.live.slice(0, 20), hand: V.hand.slice(0, 12), after: V.after, osc: V.osc.slice(0, 6) } });
      }
      {
        // La v3 toca con las muestras grabadas: cada nota sale de una muestra de su cuerda, afinada a su tono.
        const G = Object.values(R.v3.demos).flatMap((d) => d.guitar);
        const OPEN = [40, 45, 50, 55, 59, 64];
        const okNote = (g) => { if (g.mode !== 'muestra') return false; const played = 440 * Math.pow(2, (g.sampleMidi - 69) / 12) * g.rate; const m = 69 + 12 * Math.log2(g.f / 440); return Math.abs(played / g.f - 1) < 0.002 && Math.abs(12 * Math.log2(g.rate)) <= 1.5 && m >= OPEN[g.string] - 0.01 && g.end > g.t; };
        check(`${label} · ${variant}: «Escuchar» suena con la guitarra grabada (${G.length} notas, cada una en su cuerda y afinada)`, G.length > 60 && G.every(okNote), G.filter((g) => !okNote(g)).slice(0, 3));
      }
      check(`${label} · ${variant}: cambiar de pestaña para la demostración y el estilo elegido se mantiene`, JSON.stringify(R.legacy.stop) === JSON.stringify(R.v3.stop) && R.v3.stop.lit === 0, { L: R.legacy.stop, V: R.v3.stop });
      if (variant !== 'ámbar') break;
    }

    // Practicar: los juegos se abren en la app actual con el ritmo elegido
    for (const [game, id, sel] of [['salto', 'rumba', 'Practicar (Salto)'], ['mastil', 'rock', 'Tocar (Mástil)']]) {
      const res = {};
      for (const app of ['legacy', 'v3']) {
        await page.goto(BLANK); await prepare(page); await boot(app, page, '?vista=aprende-rhythms');
        if (id === 'rock') await selectCat(page, app, 2);
        await page.locator(`#lessons-body > div:has(#rhy-grid-${id}) button`, { hasText: sel }).click();
        await page.waitForTimeout(app === 'v3' ? 2800 : 500);
        // La dirección no se compara: desde la v3 el juego llega por enlace y la app actual muestra ?vista=salto|mastil.
        res[app] = await page.evaluate(() => ({
          legacy: location.pathname === '/Trasteo/', lessons: !!document.getElementById('lessons-modal') && !document.getElementById('lessons-modal').classList.contains('hidden'),
          cube: !document.getElementById('view-rhythm-cube')?.classList.contains('hidden'), game: !document.getElementById('view-game')?.classList.contains('hidden'),
          pattern: typeof rcPattern !== 'undefined' ? JSON.stringify(rcPattern) : null, style: document.getElementById('gh-rhythm-style')?.value ?? null,
        }));
      }
      if (game === 'salto') check(`${label}: «${sel}» (${id}) abre el juego en la app actual igual que si se pulsa allí`, JSON.stringify(res.legacy) === JSON.stringify(res.v3) && res.v3.legacy && res.v3.cube, res);
      // El Mástil ya es de la v3: se abre en ella con el mismo estilo que en la app actual
      else check(`${label}: «${sel}» (${id}) abre el Mástil de la v3 con el mismo estilo que la app actual`, !res.v3.legacy && res.v3.game && res.legacy.game && res.v3.style === res.legacy.style && !res.v3.lessons, res);
    }

    // ---------- Cambios (modo Toque, reloj simulado) ----------
    const C = {};
    for (const app of ['legacy', 'v3']) {
      const cp = await ctx.newPage(); watch(cp, label + ' cambios'); await routes(cp, SONGS);
      await cp.clock.install();
      await cp.goto(BLANK); await prepare(cp);
      await cp.goto(`${ORIGIN}/Trasteo/${app === 'v3' ? 'v3/' : ''}?vista=aprende-changes`, { waitUntil: 'load' });
      await cp.clock.runFor(app === 'legacy' ? 2400 : 900);
      await cp.evaluate(() => { document.getElementById('trasteo-intro-overlay')?.remove(); document.getElementById('intro-overlay')?.remove(); });
      // Reloj parado: solo avanza con runFor, así las dos apps viven exactamente los mismos milisegundos.
      await cp.clock.pauseAt(await cp.evaluate(() => Date.now() + 100));
      C[app] = await changesScript(cp);
      await cp.close();
    }
    const badC = C.legacy.out.map((l, i) => ({ step: l.name, keys: diff(l.s, C.v3.out[i].s), osc: !sameOsc(l.osc, C.v3.out[i].osc) ? { L: l.osc, V: C.v3.out[i].osc } : null })).filter((x) => x.keys.length || x.osc);
    check(`${label}: Cambios (Toque), ${C.legacy.out.length} pasos con la misma pantalla, los mismos avisos y los mismos clics de cuenta atrás`, badC.length === 0,
      badC.slice(0, 2).map((x) => ({ ...x, L: x.keys[0] && JSON.stringify(C.legacy.out.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 700), V: x.keys[0] && JSON.stringify(C.v3.out.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 700) })));
    const v = (n) => C.v3.out.find((x) => x.name === n).s;
    check(`${label}: cuenta atrás, 7 cambios, récord y «tu récord es 7» como en la app actual`,
      /^7/.test(v('fin del minuto').text.replace(/^.*?nuevorécord!/, '')) && v('aviso de récord').toast === '🏆 ¡Nuevo récord en D ↔ A: 7 cambios!' && /turécordes7/.test(v('otra · fin').text),
      { fin: v('fin del minuto').text.slice(0, 300), toast: v('aviso de récord').toast, otra: v('otra · fin').text.slice(0, 300) });
    const hist = (s) => s.changes && Object.fromEntries(Object.entries(s.changes).map(([k, d]) => [k, { ...d, hist: d.hist.map((h) => ({ ...h, d: 'hoy' })) }]));
    check(`${label}: lo guardado (récords, historial, minutos de práctica y calentamiento del día) es idéntico`,
      JSON.stringify(hist(C.legacy.saved)) === JSON.stringify(hist(C.v3.saved)) && JSON.stringify(C.legacy.saved.routine) === JSON.stringify(C.v3.saved.routine) && C.v3.saved.changes && C.v3.saved.changes['D-A'].bestTap === 7,
      { L: C.legacy.saved, V: C.v3.saved });

    // ---------- Recordatorio diario ----------
    const RM = {};
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK); await prepare(page);
      await page.evaluate(() => caches.delete('trasteo-reminder'));
      if (app === 'legacy') { await legacyBoot(page, ''); await page.evaluate(() => openSettingsModal()); }
      else {
        await v3Boot(page, '');
        if (await page.locator('#settings-header-btn').isVisible()) await page.click('#settings-header-btn');
        else { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.click('#bn-sheet .bn-panel > div:last-child > button:last-child'); }
      }
      await page.waitForTimeout(400);
      const dlg = app === 'legacy' ? page.locator('#settings-modal') : page.locator('[role=dialog]');
      const box = dlg.locator('div.space-y-2', { hasText: 'Recordatorio diario' }).first();
      const read = async () => ({
        toast: await page.evaluate(() => { const t = document.getElementById('toast-msg'); return t && !t.classList.contains('hidden') ? t.textContent.trim() : null; }),
        on: await box.locator('button[role=switch]').getAttribute('aria-checked'), cls: await box.locator('button[role=switch]').getAttribute('class'),
        time: await box.locator('input[type=time]').inputValue(), disabled: await box.locator('input[type=time]').isDisabled(),
        saved: await page.evaluate(() => localStorage.getItem('trasteo_reminder_v1')),
        cache: await page.evaluate(async () => { const c = await caches.open('trasteo-reminder'); const r = await c.match('reminder-config'); return r ? r.text() : null; }),
        text: (await box.innerText()).replace(/\s+/g, ' ').trim(),
        periodic: await page.evaluate(() => window.__periodic),
      });
      const s = [await read()];
      await box.locator('button[role=switch]').click(); await page.waitForTimeout(400); s.push(await read());
      await box.locator('input[type=time]').fill('07:30'); await box.locator('input[type=time]').dispatchEvent('change'); await page.waitForTimeout(400); s.push(await read());
      await box.locator('button[role=switch]').click(); await page.waitForTimeout(400); s.push(await read());
      RM[app] = s;
    }
    check(`${label}: recordatorio diario (activar, cambiar la hora, desactivar): mismos avisos, mismo interruptor y lo mismo guardado`,
      JSON.stringify(RM.legacy) === JSON.stringify(RM.v3) && RM.v3[1].toast === 'Te avisaremos cada día a las 19:00' && RM.v3[3].toast === 'Recordatorio desactivado' && /"time":"07:30"/.test(RM.v3[2].saved || '') && RM.v3[1].periodic.length === 1,
      { L: RM.legacy, V: RM.v3 });

    // ---------- Navegación ----------
    await page.goto(BLANK); await prepare(page);
    await v3Boot(page, '?vista=aprende-theory');
    await page.click('#learn-tab-rhythms'); await page.waitForTimeout(300);
    const r1 = await page.evaluate(() => ({ url: location.href, title: document.getElementById('lessons-title')?.textContent }));
    await page.click('#learn-tab-changes'); await page.waitForTimeout(300);
    const r2 = await page.evaluate(() => ({ url: location.href, title: document.getElementById('lessons-title')?.textContent }));
    check(`${label}: las pestañas Ritmos y Cambios ya se abren en la v3`, r1.url.includes('/Trasteo/v3/') && r1.title === 'Ritmos' && r2.url.includes('/Trasteo/v3/') && r2.title === 'Cambios en un minuto', { r1, r2 });
    await v3Boot(page, '?vista=aprende-changes');
    check(`${label}: ?vista=aprende-changes abre la v3 en «Cambios en un minuto»`, await page.evaluate(() => document.getElementById('lessons-title')?.textContent) === 'Cambios en un minuto' && page.url().includes('/Trasteo/v3/'), page.url());
    if (label === 'mobile') {
      await v3Boot(page, '');
      await page.click('#bottom-nav [data-bn="games"]'); await page.waitForTimeout(300);
      await page.locator('#bn-sheet button', { hasText: 'Cambios en un minuto' }).click(); await page.waitForTimeout(400);
      check(`${label}: «Útiles → Cambios en un minuto» abre esa pestaña en la v3`, page.url().includes('/Trasteo/v3/') && await page.evaluate(() => document.getElementById('lessons-title')?.textContent) === 'Cambios en un minuto', page.url());
    }
    await ctx.close();
  } catch (e) { check(`${label}: la prueba terminó sin fallar`, false, String(e).slice(0, 600)); }

  // ---------- Cambios con micrófono simulado ----------
  if (!process.env.SKIP_MIC) {
    const mb = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wavChords('do-sol')}`, '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await mb.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block', permissions: ['microphone'] });
    const page = await ctx.newPage(); watch(page, 'mic'); await routes(page, SONGS);
    const res = {};
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK); await prepare(page);
      await boot(app, page, '?vista=aprende-changes');
      await page.locator('#lessons-body > div.flex.overflow-x-auto button').nth(1).click(); // C ↔ G
      await bodyBtn(page, 'Empezar 1 minuto');
      await page.waitForTimeout(3600 + 61000);
      res[app] = await page.evaluate(() => { const sc = JSON.parse(localStorage.getItem('trasteo_scores_v1') || '{}'); return { d: sc.changes && sc.changes['C-G'], text: document.getElementById('lessons-body').innerText.replace(/\s+/g, ' ').slice(0, 200) }; });
    }
    const nL = res.legacy.d?.best ?? -1, nV = res.v3.d?.best ?? -1;
    check(`micrófono: con Do y Sol alternando, las dos apps cuentan los cambios (actual ${nL}, v3 ${nV})`, nL >= 15 && nV >= 15 && Math.abs(nL - nV) <= 3 && res.v3.d.hist[0].m === 'mic', res);
    await mb.close();
  }
  // Sin micrófono: las dos pasan al modo Toque con el mismo aviso
  {
    const nb = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const ctx = await nb.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
    const page = await ctx.newPage(); watch(page, 'sin micro'); await routes(page, SONGS);
    const res = {};
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK); await prepare(page); await boot(app, page, '?vista=aprende-changes');
      await bodyBtn(page, 'Empezar 1 minuto'); await page.waitForTimeout(300);
      res[app] = await snap(page);
    }
    check('sin permiso de micrófono: mismo aviso y las dos pasan al modo «Toque»', diff(res.legacy, res.v3).length === 0 && res.v3.toast === 'No pude acceder al micrófono: usa el modo «Toque»', { keys: diff(res.legacy, res.v3), L: res.legacy.toast, V: res.v3.toast });
    await nb.close();
  }
  await b.close();

  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 2400)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas · ${DIR}`);
  process.exit(bad.length ? 1 : 0);
})();
