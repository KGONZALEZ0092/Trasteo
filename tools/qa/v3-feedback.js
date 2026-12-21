// Cambios pedidos por el usuario (diciembre de 2026), en escritorio e iPhone 13 con Supabase simulado:
//  · Modo Bolo / pantalla completa: la barra flotante tiene «−» y «+» de velocidad, la guarda y el auto-scroll
//    va de verdad más rápido o más lento;
//  · «Cómo tocarla»: ritmo y arpegio según la etiqueta (#rumba → rumba), suenan con los acordes de la canción,
//    llevan a Aprende › Ritmos y al diccionario con su ficha a la vista; sin etiqueta de estilo, sugerencia general;
//  · modo oscuro: la canción y la tarjeta sin textos ilegibles (contraste ≥ 3) y etiquetas de colores.
// Uso: (cd app && npm run build) && OUT=/ruta/capturas node tools/qa/v3-feedback.js
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const S = process.env.OUT || require('os').tmpdir();

const LONG = Array.from({ length: 60 }, (_, i) => `[Am]Línea ${i + 1} de la [G]canción [F]larga [E]fin`).join('\n');
const SONGS = [
  { id: 21, slug: 'r1', artist: 'Prueba', title: 'Rumba Larga', url: 'u1', raw_content: LONG, submitted_by: null, submitted_by_id: null, hidden: false },
  { id: 22, slug: 'r2', artist: 'Otra', title: 'Sin Estilo', url: 'u2', raw_content: '[C]Hola [G]que [Am]tal [F]hoy', submitted_by: null, submitted_by_id: null, hidden: false },
];
const toList = async (page) => { await page.evaluate(() => history.replaceState(null, '', location.pathname)); await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(900); };
const addTag = async (page, label, tag) => {
  if (label === 'mobile') { const mini = page.locator('#song-controls-mini button'); if (await mini.count() && await mini.first().getAttribute('aria-expanded') === 'false') await mini.first().click(); }
  const input = page.getByPlaceholder(/tag/i).first();
  if (!(await input.isVisible())) { await page.getByRole('button', { name: /^Más$/ }).first().click(); await page.waitForTimeout(150); }
  await input.fill(tag); await input.press('Enter'); await page.waitForTimeout(300);
};
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };

// Registro de lo que suena: percusión y osciladores; las cuerdas de la guitarra (muestras grabadas o síntesis)
// las apunta la propia guitarra en __trasteoGuitar (tono y momento de cada nota).
const AUDIO_SPY = () => {
  window.__snd = []; window.__trasteoGuitar = [];
  const origBuf = BaseAudioContext.prototype.createBufferSource;
  BaseAudioContext.prototype.createBufferSource = function () {
    const s = origBuf.call(this); const st = s.start.bind(s);
    s.start = (when, ...r) => {
      const b = s.buffer; let f = null;
      if (b && b.duration > 10) return st(when, ...r); // muestras de guitarra: se apuntan en __trasteoGuitar
      if (b && b.duration > 1) {
        const x = b.getChannelData(0), sr = b.sampleRate; let best = -1, lag0 = 0;
        for (let lag = Math.floor(sr / 1400); lag < Math.floor(sr / 30); lag++) { let acc = 0; for (let n = 1000; n < 5000; n++) acc += x[n] * x[n + lag]; if (acc > best) { best = acc; lag0 = lag; } }
        f = sr / lag0;
      }
      window.__snd.push(f ? { k: 'cuerda', f } : { k: 'ruido' }); return st(when, ...r);
    };
    return s;
  };
  const origOsc = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () { const o = origOsc.call(this); window.__snd.push({ k: 'osc' }); return o; };
};
const CONTRAST = () => {
  const rgb = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); return { r, g, b, a }; };
  const L = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; } } let base = { r: 0, g: 0, b: 0 }; for (let i = layers.length - 1; i >= 0; i--) { const c = layers[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  const bad = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
  while (w.nextNode()) {
    const el = w.currentNode.parentElement; if (!el || seen.has(el) || !w.currentNode.textContent.trim()) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) continue;
    let hidden = false; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.5) { hidden = true; break; } } if (hidden) continue;
    const fg = rgb(getComputedStyle(el).color), bg = bgOf(el); const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const a = L(f), b = L(bg); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 3) bad.push(`${w.currentNode.textContent.trim().slice(0, 30)} (${ratio.toFixed(2)})`);
  }
  return bad;
};

(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await page.addInitScript(AUDIO_SPY);
    await routes(page, SONGS);
    await page.goto('http://app.local/Trasteo/v3/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('trasteo_setlists_v1', JSON.stringify([{ id: 'sl1', name: 'Bolo QA', songIds: [21, 22], songMeta: {}, createdAt: Date.now() }]));
      const d = new Date(); localStorage.setItem('trasteo_scores_v1', JSON.stringify({ lastActiveDay: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }));
    });
    await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(1200);

    // ---------- Modo Bolo: velocidad ----------
    await page.getByRole('button', { name: /setlists/i }).first().click(); await page.waitForTimeout(200);
    await page.locator('button', { hasText: 'Bolo QA (2)' }).click(); await page.waitForTimeout(150);
    await page.getByRole('button', { name: /Empezar bolo/i }).click(); await page.waitForTimeout(400);
    const bar = page.locator('#fullscreen-floating-bar');
    const speedText = () => page.locator('#fs-scroll-speed').textContent();
    check(`${label}: el Modo Bolo muestra la velocidad en la barra flotante`, await bar.isVisible() && (await speedText()) === '1.0x', await speedText());
    const minus = bar.getByRole('button', { name: 'Más lento' }), plus = bar.getByRole('button', { name: 'Más rápido' });
    for (let i = 0; i < 4 && !(await plus.isDisabled()); i++) await plus.click(); await page.waitForTimeout(100);
    const prefs2 = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}').scrollSpeedMultiplier);
    check(`${label}: «+» sube a 2.0x y se guarda`, (await speedText()) === '2.0x' && prefs2 === 2, { t: await speedText(), prefs2 });
    // ¿Va más rápido de verdad? Se mide cuánto baja la página en 2 s a 2x y a 0,5x.
    const measure = async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await bar.locator('button:has(i.fa-play), button:has(i.fa-pause)').click(); // play
      const y0 = await page.evaluate(() => scrollY); await page.waitForTimeout(2000); const y1 = await page.evaluate(() => scrollY);
      await bar.locator('button:has(i.fa-pause)').click(); // pausa
      return y1 - y0;
    };
    const fast = await measure();
    for (let i = 0; i < 6 && !(await minus.isDisabled()); i++) await minus.click();
    const slow = await measure();
    check(`${label}: «−» baja a 0.5x y el auto-scroll va más despacio (2x: ${fast}px, 0.5x: ${slow}px en 2 s)`, (await speedText()) === '0.5x' && fast > 0 && slow > 0 && fast > slow * 2.5, { fast, slow, t: await speedText() });
    for (let i = 0; i < 12 && !(await minus.isDisabled()); i++) await minus.click();
    check(`${label}: no baja de 0.25x («−» desactivado)`, (await speedText()) === '0.25x' && await minus.isDisabled());
    if (label === 'mobile') await page.screenshot({ path: `${S}/fb-${label}-bolo.png` });
    const box = await bar.boundingBox(); const vw = await page.evaluate(() => innerWidth);
    check(`${label}: la barra cabe en la pantalla`, box && box.x >= 0 && box.x + box.width <= vw, { box, vw });
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    // ---------- «Cómo tocarla» ----------
    await toList(page);
    await page.getByText('Rumba Larga').first().click(); await page.waitForTimeout(300);
    const card = page.locator('#song-suggest');
    const startOpen = (await card.locator('button[aria-expanded]').getAttribute('aria-expanded')) === 'true';
    check(`${label}: «Cómo tocarla» empieza ${label === 'mobile' ? 'plegada en el móvil' : 'desplegada en escritorio'}`, startOpen === (label === 'desktop'));
    if (!startOpen) await card.locator('button[aria-expanded]').click();
    check(`${label}: sin etiquetas, «Cómo tocarla» da la sugerencia general`, /sugerencia general/.test(await card.innerText()));
    await addTag(page, label, 'Rumba');
    const cardText = await card.innerText();
    check(`${label}: la canción con #rumba sugiere el ritmo y el arpegio de rumba`, /por la etiqueta #Rumba/.test(cardText) && /Rumba flamenca/.test(cardText) && /arpegio/i.test(cardText) && /Am G F E/.test(cardText), cardText.slice(0, 300));
    await page.evaluate(() => { window.__snd = []; window.__trasteoGuitar = []; });
    await card.getByRole('button', { name: /Escuchar con sus acordes/ }).first().click();
    await page.waitForFunction(() => window.__trasteoGuitar.length > 0, null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(300);
    const snd = await page.evaluate(() => window.__snd);
    const strings = (await page.evaluate(() => window.__trasteoGuitar)).map((g) => ({ f: g.f, mode: g.mode }));
    // Am (voicing x02210): A2 110 Hz como nota más grave; con F y G también aparecen ~87 y ~98 Hz.
    const near = (f) => strings.some((s) => Math.abs(s.f / f - 1) < 0.02);
    // (los osciladores que aparecen son el cuerpo de la caja de percusión, como en la app actual)
    check(`${label}: «Escuchar» del ritmo toca la guitarra grabada con los acordes de la canción, y percusión`, strings.length > 40 && strings.every((s) => s.mode === 'muestra') && snd.some((s) => s.k === 'ruido') && near(110) && near(87.31) && near(98) && near(82.41), { n: strings.length, modes: [...new Set(strings.map((s) => s.mode))], kinds: [...new Set(snd.map((s) => s.k))], sample: strings.slice(0, 8).map((s) => Math.round(s.f)) });
    check(`${label}: el botón pasa a «Parar»`, (await card.getByRole('button', { name: 'Parar' }).count()) === 1);
    await card.getByRole('button', { name: 'Parar' }).click();
    await page.evaluate(() => { window.__snd = []; window.__trasteoGuitar = []; });
    await card.getByRole('button', { name: /Escuchar con sus acordes/ }).nth(1).click();
    await page.waitForFunction(() => window.__trasteoGuitar.length > 0, null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(300);
    const arpS = (await page.evaluate(() => window.__trasteoGuitar)).filter((g) => g.mode === 'muestra');
    check(`${label}: «Escuchar» del arpegio recorre los acordes de la canción`, arpS.length >= 32 && arpS.some((s) => Math.abs(s.f / 110 - 1) < 0.02) && arpS.some((s) => Math.abs(s.f / 87.31 - 1) < 0.02), { n: arpS.length, f: arpS.slice(0, 10).map((s) => Math.round(s.f)) });
    await card.getByRole('button', { name: 'Parar' }).click();
    if (label === 'mobile') await card.screenshot({ path: `${S}/fb-${label}-suggest.png` });
    await card.getByRole('button', { name: 'Ver en Ritmos' }).click(); await page.waitForTimeout(900);
    const inRhythms = await page.evaluate(() => { const el = document.querySelector('[data-rhythm="rumba"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { url: location.search, visible: r.top < innerHeight && r.bottom > 0, ring: el.classList.contains('ring-2') }; });
    check(`${label}: «Ver en Ritmos» abre Aprende › Ritmos con la rumba a la vista`, inRhythms && inRhythms.url === '?vista=aprende-rhythms' && inRhythms.visible && inRhythms.ring, inRhythms);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.locator('#song-suggest').getByRole('button', { name: 'Ver en el diccionario' }).click(); await page.waitForTimeout(700);
    const inDict = await page.evaluate(() => { const el = document.querySelector('[data-arp="rumba-arpegio"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { visible: r.top < innerHeight && r.bottom > 0, active: /border-amber-500/.test(el.className), head: document.querySelector('#chord-explorer-modal')?.textContent.includes('Am') }; });
    check(`${label}: «Ver en el diccionario» abre Arpegios con «Rumba flamenca» elegido sobre Am`, inDict && inDict.visible && inDict.active && inDict.head, inDict);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    // Sin etiqueta de estilo → general; al añadir #bolero cambia al momento.
    await toList(page);
    await page.getByText('Sin Estilo').first().click(); await page.waitForTimeout(300);
    const gen = await page.locator('#song-suggest').innerText();
    check(`${label}: sin etiqueta de estilo, sugerencia general y aviso para añadir una`, /sugerencia general/.test(gen) && /rasgueo universal/i.test(gen) && /Añade una etiqueta de estilo/.test(gen), gen.slice(0, 200));
    await addTag(page, label, 'bolero');
    const bol = await page.locator('#song-suggest').innerText();
    check(`${label}: al añadir #bolero la sugerencia pasa a bolero`, /por la etiqueta #bolero/.test(bol) && /Bolero/.test(bol), bol.slice(0, 200));
    // Plegar y recordar
    await page.locator('#song-suggest button[aria-expanded]').click(); await page.waitForTimeout(100);
    await page.reload(); await page.waitForTimeout(900);
    check(`${label}: plegada se recuerda al recargar`, (await page.locator('#song-suggest button[aria-expanded]').getAttribute('aria-expanded')) === 'false');
    await page.locator('#song-suggest button[aria-expanded]').click();

    // ---------- Modo oscuro en la canción ----------
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}'); p.darkMode = true; localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); });
    await page.reload(); await page.waitForTimeout(900);
    const badSong = await page.evaluate(CONTRAST);
    check(`${label}: modo oscuro, canción + «Cómo tocarla»: ningún texto con contraste < 3`, badSong.length === 0, badSong.slice(0, 8));
    await page.screenshot({ path: `${S}/fb-${label}-song-dark.png` });
    await toList(page);
    const tone = await page.evaluate(() => { const el = document.querySelector('#song-list [data-tone]'); return el && getComputedStyle(el).color; });
    const badList = await page.evaluate(CONTRAST);
    check(`${label}: modo oscuro, lista: etiquetas de color y ningún texto ilegible`, tone && tone !== 'rgb(255, 255, 255)' && badList.length === 0, { tone, badList: badList.slice(0, 6) });
    await page.screenshot({ path: `${S}/fb-${label}-list-dark.png` });
    if (label === 'mobile') {
      const main = await page.evaluate(() => getComputedStyle(document.querySelector('#bottom-nav .bn-tile-main')).backgroundColor);
      check(`${label}: modo oscuro, el botón central de la barra inferior conserva su color`, main === 'rgb(251, 191, 36)', main);
    }

    check(`${label}: sin errores de JavaScript`, errs.length === 0, errs.slice(0, 5));
    await ctx.close();
  }
  await b.close();
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '  ' + JSON.stringify(r.extra).slice(0, 600)}`);
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} comprobaciones`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
