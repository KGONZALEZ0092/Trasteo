// Bloque 7 (3ª parte): «Diccionario Panorámico de Acordes» de la v3 frente a la app actual (escritorio e iPhone 13).
//  · Pestaña «Acordes»: cabecera (diagrama, nombre y notas), formas de tocar, cuadrícula de 24 acordes, instrumentos
//    y tamaños S/M/L: mismos SVG, textos y selección que la actual, con el tema por defecto y con otro tema, oscuro,
//    zurdos y Do Re Mi.
//  · Pestaña «Arpegios por Ritmo»: acorde base, categorías, «Lento», tarjetas y tablaturas idénticas.
//  · Sonido: las mismas notas (frecuencia y momento) al elegir acordes y formas, «Golpe», «Arpegio» y «Escuchar».
//  · Navegación: cabecera, «Útiles» del móvil, botón «Acordes» de la canción, ?vista=diccionario, cerrar con la X,
//    con Escape y pulsando fuera, y lo elegido se conserva al volver a abrir.
// Uso: (cd app && npm run build) && node tools/qa/v3-dictionary.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-dict-'));
const ORIGIN = 'https://app.local';
const BLANK = `${ORIGIN}/Trasteo/v3/vacio`;

const AUDIO_SPY = () => {
  window.__osc = []; window.__trasteoGuitar = [];
  const orig = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () {
    const o = orig.call(this); const ctx = this; let logged = false;
    const set = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (v, when) => { if (!logged) { logged = true; window.__osc.push({ f: Math.round(v * 100) / 100, t: when - ctx.currentTime, type: o.type }); } return set(v, when); };
    return o;
  };
};
// Los arpegios de la v3 suenan con la guitarra (muestras grabadas), que apunta cada nota en __trasteoGuitar.
const takeOsc = (page) => page.evaluate(() => {
  const g = (window.__trasteoGuitar || []).map((x) => ({ f: Math.round(x.f * 100) / 100, t: x.t, type: 'guitarra' }));
  const o = [...window.__osc, ...g].sort((a, b) => a.t - b.t).map((x) => `${x.type}:${x.f}@${x.t.toFixed(2)}`); window.__osc = []; window.__trasteoGuitar = []; return o;
});
const settleOsc = async (page, ms = 6000) => { let n = -1; for (let t = 0; t < ms; t += 250) { const k = await page.evaluate(() => window.__osc.length + (window.__trasteoGuitar || []).length); if (k > 0 && k === n) return; n = k; await page.waitForTimeout(250); } };
// Mismo tono (la onda triangular de la actual o la guitarra de la v3) y mismo momento (±20 ms, ±25 ms con el
// pequeño adelanto o retraso humano de la guitarra), sin importar el orden.
const sameOsc = (a, b) => {
  if (a.length !== b.length) return false;
  const used = new Array(b.length).fill(false);
  const tone = (p, q) => p === q || (() => { const [k1, f1] = p.split(':'), [k2, f2] = q.split(':'); return [k1, k2].sort().join() === 'guitarra,triangle' && Math.abs(f1 / f2 - 1) < 0.002; })();
  return a.every((x) => { const [p, t] = x.split('@'); const j = b.findIndex((y, k) => { if (used[k]) return false; const [q, u] = y.split('@'); return tone(p, q) && Math.abs(Number(t) - Number(u)) <= 0.025; }); if (j < 0) return false; used[j] = true; return true; });
};

const legacyBoot = async (page, q = '?vista=diccionario') => {
  await page.goto(`${ORIGIN}/Trasteo/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page, q = '?vista=diccionario') => { await page.goto(`${ORIGIN}/Trasteo/v3/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(900); };

// Estado visible del diccionario, normalizado para las dos apps (en la actual, lo oculto lleva la clase «hidden»).
const snap = (page) => page.evaluate(() => {
  const sp = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  // Textos sin espacios: en la app actual hay saltos de línea entre elementos (no se ven).
  const ns = (s) => String(s || '').replace(/\s+/g, '');
  const vis = (id) => { const el = document.getElementById(id); return !!el && !el.classList.contains('hidden'); };
  const cls = (id) => sp(document.getElementById(id)?.className);
  const svg = (el) => el?.querySelector('svg')?.outerHTML ?? null;
  const out = {
    title: sp(document.getElementById('explorer-chord-title').textContent), notes: sp(document.getElementById('explorer-chord-notes').textContent),
    head: svg(document.getElementById('explorer-chord-diagram')),
    tabs: [cls('exp-tab-chords'), cls('exp-tab-arpeggios')], toolbar: vis('exp-chords-toolbar'), gridShown: vis('explorer-chords-grid'), arpShown: vis('explorer-arpeggios-panel'),
    voicings: null, grid: null, arp: null,
  };
  if (vis('explorer-chord-voicings')) {
    const box = document.getElementById('explorer-chord-voicings');
    out.voicings = { head: [...box.querySelectorAll('span')].slice(0, 2).map((s) => sp(s.textContent)), items: [...box.querySelectorAll('button')].map((b) => ({ svg: svg(b), name: ns(b.textContent), cls: sp(b.className) })) };
  }
  if (out.toolbar) out.inst = ['guitar', 'bass', 'piano', 'ukulele', 'grid-mini', 'grid-compact', 'grid-detailed'].map((k) => cls('exp-' + (k.startsWith('grid') ? k : 'inst-' + k)));
  if (out.gridShown) {
    const g = document.getElementById('explorer-chords-grid');
    out.grid = { cls: sp(g.className), items: [...g.children].map((c) => ({ label: ns(c.querySelector('span').textContent), text: ns(c.textContent), svg: svg(c), cls: sp(c.className) })) };
  }
  if (out.arpShown) {
    const p = document.getElementById('explorer-arpeggios-panel');
    const [quick, cats, note, ...cards] = [...p.children];
    out.arp = {
      quick: [...quick.querySelectorAll('button')].map((b) => [ns(b.textContent), sp(b.className)]), quickLabel: sp(quick.querySelector('span').textContent),
      // «Normal / Lento»: en la app clásica es el último botón de la fila de categorías; en la v3 va debajo de cada
      // «Escuchar» (cambio pedido). Se compara su estado, no su sitio.
      cats: [...cats.querySelectorAll('button')].filter((b) => !/^(Normal|Lento)$/.test(ns(b.textContent))).map((b) => [ns(b.textContent), sp(b.className)]), note: sp(note.textContent),
      slow: (() => { const lb = [...cats.querySelectorAll('button')].find((b) => /^(Normal|Lento)$/.test(ns(b.textContent))); if (lb) return ns(lb.textContent) === 'Lento'; const t = p.querySelector('[data-speed-toggle] button[aria-pressed="true"]'); return t ? ns(t.textContent) === 'Lento' : null; })(),
      cards: cards.map((c) => { const k = c.cloneNode(true); k.querySelectorAll('[data-speed-toggle]').forEach((e) => e.remove()); return { cls: sp(c.className), text: sp(k.textContent), tab: c.querySelector('.bg-zinc-950').outerHTML }; }),
    };
  }
  return out;
});
const diff = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const gridItem = (page, i) => page.locator('#explorer-chords-grid > *').nth(i).click();

async function script(page) {
  const out = [];
  const step = async (name, fn) => { await fn(); await page.waitForTimeout(150); if (/escuchar/.test(name)) await settleOsc(page); out.push({ name, s: await snap(page), osc: await takeOsc(page) }); };
  await takeOsc(page);
  await step('inicio', async () => {});
  await step('elige G', () => gridItem(page, 14));
  await step('elige F#m', () => gridItem(page, 13));
  await step('forma 2', () => page.locator('#explorer-chord-voicings button').nth(1).click());
  await step('Golpe', () => page.locator('#chord-explorer-modal button:has-text("Golpe")').click());
  await step('Arpegio', () => page.click('#exp-arp-btn'));
  await step('elige Bb', () => gridItem(page, 20));
  for (const k of ['piano', 'ukulele', 'bass']) await step(`instrumento ${k}`, () => page.click('#exp-inst-' + k));
  await step('tamaño S', () => page.click('#exp-grid-mini'));
  await step('elige Ebm', () => gridItem(page, 7));
  await step('tamaño L', () => page.click('#exp-grid-detailed'));
  await step('guitarra', () => page.click('#exp-inst-guitar'));
  await step('pestaña arpegios', () => page.click('#exp-tab-arpeggios'));
  await step('acorde base Am', () => page.locator('#explorer-arpeggios-panel > div:nth-child(1) button').nth(2).click());
  await step('escuchar 2º', () => page.locator('#explorer-arpeggios-panel button:has-text("Escuchar")').nth(1).click());
  await page.waitForTimeout(500); await takeOsc(page);
  await step('categoría folk', () => page.locator('#explorer-arpeggios-panel > div:nth-child(2) button').nth(3).click());
  await step('lento', async () => { if (await page.locator('[data-speed-toggle]').count()) await page.locator('[data-speed-toggle] button:has-text("Lento")').first().click(); else await page.locator('#explorer-arpeggios-panel > div:nth-child(2) button').last().click(); });
  await step('acorde base E7', () => page.locator('#explorer-arpeggios-panel > div:nth-child(1) button').nth(8).click());
  await step('escuchar 3º lento', () => page.locator('#explorer-arpeggios-panel button:has-text("Escuchar")').nth(2).click());
  await page.waitForTimeout(500); await takeOsc(page);
  await step('categoría todos', () => page.locator('#explorer-arpeggios-panel > div:nth-child(2) button').nth(0).click());
  await step('forma 3 en arpegios', () => page.locator('#explorer-chord-voicings button').last().click());
  await step('pestaña acordes', () => page.click('#exp-tab-chords'));
  await step('tamaño M', () => page.click('#exp-grid-compact'));
  return out;
}

(async () => {
  const VIEWS = [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]];
  const errs = [];
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of VIEWS) {
    const mobile = label === 'mobile';
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(AUDIO_SPY);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${label}: ${m.text().slice(0, 160)}`); });
    await routes(page, SONGS);
    const isOpen = async () => (await page.locator('#chord-explorer-modal').count()) > 0 && await page.locator('#explorer-chord-title').isVisible();

    // ---------- Navegación ----------
    await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
    await v3Boot(page, '');
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Diccionario de acordes' }).click(); }
    else await page.click('#chord-dict-header-btn');
    await page.waitForTimeout(400);
    check(`${label}: ${mobile ? '«Útiles → Diccionario de acordes»' : 'el botón de la cabecera'} abre el diccionario de la v3`, page.url().endsWith('/Trasteo/v3/') && await isOpen(), page.url());
    await page.click('#chord-explorer-modal button[aria-label="Cerrar"]'); await page.waitForTimeout(200);
    const closedX = !(await isOpen());
    if (!mobile) await page.click('#chord-dict-header-btn');
    else { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Diccionario de acordes' }).click(); }
    await page.waitForTimeout(250); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const closedEsc = !(await isOpen());
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Diccionario de acordes' }).click(); }
    else await page.click('#chord-dict-header-btn');
    await page.waitForTimeout(250); await page.mouse.click(5, 5); await page.waitForTimeout(200);
    const closedOut = !(await isOpen());
    check(`${label}: se cierra con la X, con Escape y pulsando fuera`, closedX && closedEsc && closedOut, { closedX, closedEsc, closedOut });

    await v3Boot(page);
    check(`${label}: ?vista=diccionario lo abre y la dirección vuelve a la de inicio (como en la actual)`, await isOpen() && page.url().endsWith('/Trasteo/v3/'), page.url());

    // Botón «Acordes» de la canción (faltaba en la v3).
    await v3Boot(page, '');
    await page.locator('text=Canción Uno').first().click(); await page.waitForTimeout(400);
    if (mobile) { const c = page.locator('button[aria-expanded]:has-text("Controles")'); if (await c.count() && (await c.getAttribute('aria-expanded')) === 'false') await c.click(); }
    await page.click('#song-chords-dict-btn'); await page.waitForTimeout(300);
    check(`${label}: el botón «Acordes» de la canción abre el diccionario y al cerrarlo sigue la canción`,
      await isOpen() && (await page.locator('#song-chords-dict-label').textContent()) === 'Acordes', null);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check(`${label}: … y al cerrarlo sigue en la canción`, !(await isOpen()) && await page.locator('#song-chords-dict-btn').isVisible());

    // ---------- Misma pantalla, mismo sonido ----------
    for (const [variant, prefs] of [['ámbar', {}], ['violeta, oscuro, zurdos y Do Re Mi', { accentTheme: 'violet', darkMode: true, leftHanded: true, notation: 'latin' }], ['océano con piano', { accentTheme: 'ocean', instrument: 'piano' }]]) {
      await page.goto(BLANK); await page.evaluate((p) => { localStorage.clear(); localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); }, prefs);
      await legacyBoot(page); const L = await script(page);
      await v3Boot(page); const V = await script(page);
      const bad = L.map((l, i) => ({ step: l.name, keys: diff(l.s, V[i].s), osc: !sameOsc(l.osc, V[i].osc) ? { L: l.osc.slice(0, 8), V: V[i].osc.slice(0, 8) } : null }))
        .filter((x) => x.keys.length || x.osc);
      const nSound = L.reduce((n, l) => n + l.osc.length, 0);
      check(`${label} · ${variant}: ${L.length} pasos con la misma pantalla y las mismas ${nSound} notas que la app actual`, bad.length === 0 && nSound > 60,
        bad.slice(0, 2).map((x) => ({ ...x, sample: x.keys.length ? (() => { const a = L.find((l) => l.name === x.step).s[x.keys[0]], c = V.find((v) => v.name === x.step).s[x.keys[0]]; const sub = a && c && typeof a === 'object' ? Object.keys(a).find((k) => JSON.stringify(a[k]) !== JSON.stringify(c[k])) : null; const pick = (o) => JSON.stringify(sub ? o?.[sub] : o); const A = pick(a), C = pick(c); let i = 0; while (i < A.length && A[i] === C[i]) i++; return { sub, L: A.slice(Math.max(0, i - 80), i + 300), V: (C || '').slice(Math.max(0, i - 80), i + 300) }; })() : null })));
      if (variant.startsWith('violeta')) {
        check(`${label}: en Do Re Mi dice «Fa#m» (Fa# · La · Do#) y «Sib»`, V[2].s.title === 'Fa#m' && V[2].s.notes === 'Fa# · La · Do#' && V[6].s.title === 'Sib', [V[2].s.title, V[6].s.title, V[2].s.notes]);
      }
      if (variant === 'ámbar') {
        const arp = V.find((v) => v.name === 'categoría todos').s.arp;
        check(`${label}: «Todos» muestra los 40 arpegios con su tablatura`, arp.cards.length === 40 && /40/.test(arp.note), arp.cards.length);
        check(`${label}: la cuadrícula tiene los 24 acordes`, V[0].s.grid.items.length === 24 && V[0].s.grid.items[6].label === 'Eb', V[0].s.grid.items.map((i) => i.label));
      }
    }

    // ---------- Lo elegido se conserva al volver a abrir ----------
    await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
    await v3Boot(page);
    await gridItem(page, 9); await page.click('#exp-inst-ukulele'); await page.click('#exp-grid-mini');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Diccionario de acordes' }).click(); } else await page.click('#chord-dict-header-btn');
    await page.waitForTimeout(300);
    const kept = await page.evaluate(() => ({ title: document.getElementById('explorer-chord-title').textContent, uke: document.getElementById('exp-inst-ukulele').getAttribute('aria-pressed'), mini: document.getElementById('exp-grid-mini').getAttribute('aria-pressed') }));
    check(`${label}: al cerrar y volver a abrir se conserva lo elegido`, kept.title === 'Em' && kept.uke === 'true' && kept.mini === 'true', kept);

    // Capturas para comparar a ojo.
    for (const app of ['legacy', 'v3']) {
      await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
      if (app === 'legacy') await legacyBoot(page); else await v3Boot(page);
      await page.screenshot({ path: path.join(DIR, `dicc-${label}-${app}.png`) });
      await page.click('#exp-tab-arpeggios'); await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(DIR, `dicc-${label}-${app}-arpegios.png`) });
    }
    await ctx.close();
  }
  await b.close();

  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 1800)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas · capturas en ${DIR}`);
  process.exit(bad.length ? 1 : 0);
})();
