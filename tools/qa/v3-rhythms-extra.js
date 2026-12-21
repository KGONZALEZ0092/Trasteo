// Ritmos más completos, sonido único y medidor del micrófono (solo v3; escritorio e iPhone 13):
//  · Ritmos: los estilos en un desplegable (6 estilos, el elegido se mantiene), «Normal / Lento» debajo de cada
//    «Escuchar», los 8 ritmos nuevos de funk/reggae/soul y las progresiones recomendadas: al pulsar una, el ritmo
//    suena con esos acordes; «Lento» va al 70 % del tempo.
//  · Pulsar otro «Escuchar» (o «Parar») para de verdad todo lo que sonaba (cada nota y golpe recibe stop()).
//  · Diccionario: «Golpe» y «Arpegio» suenan con la guitarra acústica (ya no con el oscilador) y cada arpegio
//    tiene «Normal / Lento» debajo de su «Escuchar»; dos arpegios seguidos no se solapan.
//  · Medidor del nivel del micrófono (micrófono simulado) en el afinador, «Oír acorde», «Cambios en un minuto»,
//    las lecciones con micrófono y «Mi tono»: aparece al abrir el micrófono, se mueve con la señal y desaparece al
//    cerrarlo.
// Uso: (cd app && npx vite build) && node tools/qa/v3-rhythms-extra.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal [C]mundo [G]ya', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-rx-'));
const ORIGIN = 'https://app.local';
const BLANK = `${ORIGIN}/Trasteo/v3/vacio`;
const NEW_IDS = ['funkscratch', 'funkdisco', 'funkminor', 'funkonechord', 'onedrop', 'doubleskank', 'rocksteady', 'soul'];
const PC = (f) => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;

// Acorde de Do sostenido (con ataques) para el micrófono simulado.
function wav() {
  const sr = 48000, n = sr * 6, buf = Buffer.alloc(44 + n * 2), fr = [130.81, 164.81, 196, 261.63];
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / sr, tl = t % 1.5; let v = 0; for (const f of fr) v += Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t); buf.writeInt16LE(Math.round(v / fr.length * Math.exp(-tl * 1.5) * 0.6 * 32767), 44 + i * 2); }
  const f = path.join(DIR, 'do.wav'); fs.writeFileSync(f, buf); return f;
}

const SPY = () => {
  window.__osc = []; window.__trasteoGuitar = []; window.__stops = []; window.__starts = 0;
  const oo = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () { const o = oo.call(this); const s = o.start.bind(o); o.start = (w, ...r) => { window.__osc.push(o.type); return s(w, ...r); }; return o; };
  const st = AudioScheduledSourceNode.prototype.start, sp = AudioScheduledSourceNode.prototype.stop;
  AudioScheduledSourceNode.prototype.start = function (...a) { window.__starts++; return st.apply(this, a); };
  AudioScheduledSourceNode.prototype.stop = function (when) { window.__stops.push({ when: when ?? 0, now: this.context.currentTime }); return sp.apply(this, arguments); };
};
const settle = async (page, ms = 6000) => { let n = -1; for (let t = 0; t < ms; t += 250) { const k = await page.evaluate(() => window.__trasteoGuitar.length); if (k > 0 && k === n) return; n = k; await page.waitForTimeout(250); } };
const take = (page) => page.evaluate(() => { const g = window.__trasteoGuitar.slice(); window.__trasteoGuitar = []; window.__osc = []; window.__stops = []; return g; });
const card = (page, id) => page.locator(`[data-rhythm="${id}"]`);

(async () => {
  const errs = [];
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of [['escritorio', { viewport: { width: 1366, height: 900 } }], ['iPhone 13', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await ctx.addInitScript(SPY);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|503/.test(m.text())) errs.push(`${label}: ${m.text()}`); });
    await routes(page, SONGS);
    await page.goto(BLANK); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('trasteo_mic_later', '1'); });
    await page.goto(`${ORIGIN}/Trasteo/v3/?vista=aprende-rhythms`, { waitUntil: 'load' }); await page.waitForTimeout(900);

    // ---- Desplegable ----
    const sel = await page.evaluate(() => { const s = document.getElementById('rhy-cat-select'); return s && { n: s.options.length, labels: [...s.options].map((o) => o.textContent), value: s.value, pills: document.querySelectorAll('#lessons-body > div.flex button i.fa-fan').length }; });
    check(`${label}: los estilos están en un desplegable (6 estilos con su número de ritmos) y ya no en botones`, sel && sel.n === 6 && sel.pills === 0 && sel.labels.every((l) => /\(\d+\)$/.test(l)), sel);
    await page.selectOption('#rhy-cat-select', 'groove'); await page.waitForTimeout(150);
    const groove = await page.evaluate((ids) => ({ cards: document.querySelectorAll('[data-rhythm]').length, news: ids.filter((id) => document.querySelector(`[data-rhythm="${id}"]`)).length }), NEW_IDS);
    check(`${label}: «Funk, reggae y groove» tiene los 8 ritmos nuevos (${groove.cards} ritmos en total)`, groove.news === 8 && groove.cards >= 11, groove);
    // Debajo de «Escuchar» de cada tarjeta: «Normal / Lento»
    const under = await page.evaluate(() => [...document.querySelectorAll('[data-rhythm]')].map((c) => {
      const btn = c.querySelector('button[data-listen]'), tg = c.querySelector('[data-speed-toggle]'); if (!btn || !tg) return false;
      const a = btn.getBoundingClientRect(), t = tg.getBoundingClientRect();
      return t.top >= a.bottom - 1 && t.left < a.right && t.right > a.left && /Normal/.test(tg.textContent) && /Lento/.test(tg.textContent);
    }));
    check(`${label}: «Normal / Lento» está debajo de «Escuchar» en las ${under.length} tarjetas`, under.length > 0 && under.every(Boolean), under);
    const progsShown = await page.evaluate(() => [...document.querySelectorAll('[data-rhythm]')].filter((c) => c.querySelectorAll('[data-progs] button').length >= 2).length);
    check(`${label}: cada ritmo del estilo propone progresiones de acordes`, progsShown === groove.cards, { progsShown, cards: groove.cards });

    // ---- Progresión: el ritmo suena con esos acordes ----
    await page.selectOption('#rhy-cat-select', 'flamenco'); await page.waitForTimeout(150);
    await take(page);
    const chip = card(page, 'rumba').locator('[data-progs] button').nth(1); // «Rumba en Mi»: E F G F
    await chip.click(); await settle(page);
    const g1 = await take(page);
    const info = await page.evaluate(() => ({ pressed: document.querySelector('[data-rhythm="rumba"] [data-progs] button:nth-child(2)')?.getAttribute('aria-pressed'), head: document.querySelector('[data-rhythm="rumba"] .font-mono')?.textContent, btn: document.querySelector('[data-rhythm="rumba"] button[data-listen]')?.textContent }));
    const first = new Set(g1.filter((g) => g.t < 0.25).map((g) => PC(g.f))), all = new Set(g1.map((g) => PC(g.f)));
    const E = [4, 8, 11], F = [5, 9, 0], G = [7, 11, 2];
    check(`${label}: al pulsar «Rumba en Mi» suena el ritmo con Mi – Fa – Sol – Fa`, info.pressed === 'true' && /E F G/.test(info.head) && /Parar/.test(info.btn) && [...first].every((p) => E.includes(p)) && [...E, ...F, ...G].every((p) => all.has(p)) && [...all].every((p) => [...E, ...F, ...G].includes(p)),
      { info, first: [...first], all: [...all], n: g1.length });

    // ---- Pulsar otro «Escuchar» para el anterior ----
    const startsBefore = await page.evaluate(() => window.__starts);
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__stops = []; });
    await card(page, 'tangos').locator('button[data-listen]').click(); await page.waitForTimeout(120);
    const st = await page.evaluate(() => ({ stops: window.__stops.slice(), now: null }));
    const cut = st.stops.filter((s) => s.when > 0 && s.when - s.now <= 0.2 && s.when - s.now >= 0.1).length;
    check(`${label}: al pulsar otro «Escuchar», las ${g1.length} notas y golpes del anterior se paran de verdad (${cut} stop())`, cut >= g1.length, { cut, notes: g1.length, sample: st.stops.slice(0, 4), startsBefore });
    const btns = await page.evaluate(() => ({ rumba: document.querySelector('[data-rhythm="rumba"] button[data-listen]').textContent, tangos: document.querySelector('[data-rhythm="tangos"] button[data-listen]').textContent }));
    check(`${label}: solo el que suena muestra «Parar»`, /Escuchar/.test(btns.rumba) && /Parar/.test(btns.tangos), btns);
    await settle(page); await page.evaluate(() => { window.__stops = []; });
    await card(page, 'tangos').locator('button[data-listen]').click(); await page.waitForTimeout(150);
    const parar = await page.evaluate(() => ({ stops: window.__stops.length, lit: document.querySelectorAll('.rhy-step-live').length, btn: document.querySelector('[data-rhythm="tangos"] button[data-listen]').textContent }));
    check(`${label}: «Parar» corta el sonido y la rejilla`, parar.stops > 10 && parar.lit === 0 && /Escuchar/.test(parar.btn), parar);

    // ---- «Lento» al 70 % ----
    await take(page);
    await card(page, 'sevillanas').locator('button[data-listen]').click(); await settle(page);
    const normal = await take(page);
    await card(page, 'sevillanas').locator('[data-speed-toggle] button', { hasText: 'Lento' }).click(); await page.waitForTimeout(100);
    // Si estaba sonando, al cambiar a «Lento» vuelve a empezar ya lento.
    await settle(page);
    const slow = await take(page);
    const span = (g) => Math.max(...g.map((x) => x.t)) - Math.min(...g.map((x) => x.t));
    const ratio = span(slow) / span(normal);
    const pressedSlow = await page.evaluate(() => [...document.querySelectorAll('[data-speed-toggle] button')].filter((x) => x.textContent === 'Lento' && x.getAttribute('aria-pressed') === 'true').length);
    check(`${label}: «Lento» toca lo mismo más despacio (${ratio.toFixed(2)} veces más largo) y vale para todos los ritmos`, normal.length > 20 && slow.length === normal.length && Math.abs(ratio - 1 / 0.7) < 0.08 && pressedSlow >= 3, { n: normal.length, s: slow.length, ratio, pressedSlow });
    await card(page, 'sevillanas').locator('button[data-listen]').click();
    await card(page, 'sevillanas').locator('[data-speed-toggle] button', { hasText: 'Normal' }).click(); await page.waitForTimeout(200);

    // ---- Diccionario: guitarra acústica ----
    await page.goto(`${ORIGIN}/Trasteo/v3/?vista=diccionario`, { waitUntil: 'load' }); await page.waitForTimeout(900);
    await take(page);
    await page.locator('#chord-explorer-modal button', { hasText: 'Golpe' }).first().click(); await settle(page, 4000);
    const hit = await page.evaluate(() => ({ g: window.__trasteoGuitar.slice(), osc: window.__osc.filter((t) => t === 'triangle').length }));
    check(`${label}: «Golpe» del diccionario suena con la guitarra acústica (${hit.g.length} cuerdas, ninguna con el oscilador)`, hit.g.length >= 4 && hit.osc === 0 && hit.g.every((x) => x.mode === 'muestra'), { n: hit.g.length, osc: hit.osc, modes: [...new Set(hit.g.map((x) => x.mode))] });
    await take(page);
    await page.click('#exp-arp-btn'); await settle(page, 4000);
    const arpChord = await take(page);
    const gaps = arpChord.map((x) => x.t).sort((a, b) => a - b);
    check(`${label}: «Arpegio» del diccionario: las cuerdas una a una (≈0,12 s) con la guitarra`, arpChord.length >= 4 && gaps.slice(1).every((t, i) => Math.abs(t - gaps[i] - 0.12) < 0.01), gaps.map((x) => x.toFixed(3)));
    await page.locator('#chord-explorer-modal button', { hasText: 'Ritmo' }).first().click(); await page.waitForTimeout(200);
    const arpUnder = await page.evaluate(() => [...document.querySelectorAll('[data-arp]')].map((c) => { const btn = c.querySelector('button[data-listen]'), tg = c.querySelector('[data-speed-toggle]'); if (!btn || !tg) return false; const a = btn.getBoundingClientRect(), t = tg.getBoundingClientRect(); return t.top >= a.bottom - 1 && t.left < a.right && t.right > a.left; }));
    check(`${label}: en los ${arpUnder.length} arpegios, «Normal / Lento» está debajo de «Escuchar»`, arpUnder.length > 5 && arpUnder.every(Boolean), arpUnder.filter((x) => !x).length);
    await take(page);
    const arps = page.locator('[data-arp]');
    await arps.nth(0).locator('button[data-listen]').click(); await settle(page, 4000);
    const a0 = await take(page);
    await arps.nth(0).locator('[data-speed-toggle] button', { hasText: 'Lento' }).click(); await settle(page, 4000);
    const a0s = await take(page);
    const r2 = span(a0s) / span(a0);
    check(`${label}: «Lento» del arpegio vuelve a sonar más despacio (${r2.toFixed(2)} veces)`, a0.length > 4 && a0s.length === a0.length && Math.abs(r2 - 1.6) < 0.08, { n: a0.length, s: a0s.length, r2 });
    await page.waitForTimeout(200); await page.evaluate(() => { window.__stops = []; });
    await arps.nth(1).locator('button[data-listen]').click(); await page.waitForTimeout(120);
    const cut2 = await page.evaluate(() => window.__stops.filter((s) => s.when > 0 && s.when - s.now <= 0.2 && s.when - s.now >= 0.1).length);
    check(`${label}: otro arpegio para el anterior (${cut2} stop())`, cut2 >= a0s.length, { cut2, n: a0s.length });
    await ctx.close();
  }

  // ---- Medidor del micrófono (micrófono simulado) ----
  const mb = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav()}`, '--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of [['escritorio', { viewport: { width: 1366, height: 900 } }], ['iPhone 13', devices['iPhone 13']]]) {
    const ctx = await mb.newContext({ ...opts, serviceWorkers: 'block', permissions: ['microphone'] });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`mic ${label}: ${e.message}`));
    await routes(page, SONGS);
    await page.goto(BLANK); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('trasteo_mic_later', '1'); });
    const meter = async () => { let best = null; for (let t = 0; t < 2500; t += 250) { await page.waitForTimeout(250); const m = await page.evaluate(() => { const e = document.querySelector('[data-mic-meter]'); if (!e || !e.offsetParent) return null; return { pct: parseInt(e.querySelector('[data-mic-level-pct]').textContent, 10), w: parseFloat(e.querySelector('[data-mic-level-bar]').style.width) }; }); if (m && (!best || m.pct > best.pct)) best = m; } return best; };
    const gone = () => page.evaluate(() => !document.querySelector('[data-mic-meter]'));
    const sites = [
      // El afinador abre el micrófono solo al entrar (como la app clásica).
      ['afinador', '?vista=afinador', async () => {}, async () => page.click('#tuner-mic-btn'), true],
      ['«Oír acorde» (escalas y quintas)', '?vista=escalas', async () => page.click('#fifths-mic-btn'), async () => page.click('#fifths-mic-btn')],
      ['lección con micrófono', '?vista=aprende-theory', async () => { await page.locator('#lessons-body > button').nth(0).click(); await page.waitForTimeout(150); await page.click('#lesson-mic-btn'); }, async () => page.click('#lesson-mic-btn')],
      ['«Cambios en un minuto»', '?vista=aprende-changes', async () => { await page.locator('#lessons-body button', { hasText: 'Empezar 1 minuto' }).first().click(); await page.waitForTimeout(3600); }, async () => page.locator('#lessons-body button', { hasText: 'Cancelar' }).click()],
      ['«Mi tono»', '', async () => { await page.locator('text=Canción Uno').first().click(); await page.waitForTimeout(500); await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Mi tono').click()); await page.waitForTimeout(200); await page.click('#voice-range-btn'); }, async () => { await page.waitForTimeout(9000); }],
    ];
    for (const [name, q, on, off, autoOn] of sites) {
      await page.goto(`${ORIGIN}/Trasteo/v3/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(autoOn ? 0 : 900);
      const before = autoOn ? true : await gone();
      try { await on(); } catch (e) { check(`mic ${label} · ${name}: se abre el micrófono`, false, String(e).slice(0, 300)); continue; }
      const m = await meter();
      await off(); await page.waitForTimeout(600);
      const after = await gone();
      check(`mic ${label} · ${name}: el medidor de nivel aparece al abrir el micrófono, se mueve (${m ? m.pct : '—'} %) y desaparece al cerrarlo`, before && m && m.pct >= 30 && m.w > 20 && after, { before, m, after });
    }
    await ctx.close();
  }
  await mb.close(); await b.close();
  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 1800)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
  process.exit(bad.length ? 1 : 0);
})();
