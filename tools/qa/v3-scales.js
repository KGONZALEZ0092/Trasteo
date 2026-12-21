// Bloque 7 (2ª parte): «Escalas y Quintas» de la v3 frente a la app actual (escritorio e iPhone 13).
//  · El mástil/teclado de la escala (SVG) es idéntico en tónicas, tipos e instrumentos, con otro tema de color,
//    en modo oscuro y en Do Re Mi; también los botones de notas.
//  · Círculo de quintas: mismo SVG, resumen y acordes de la familia al pulsar tonalidades y cambiar de modo;
//    pulsar una tonalidad cambia la escala igual que en la actual.
//  · Sonido: las mismas notas (frecuencias y momentos) al tocar la escala, las notas, los acordes y el bucle,
//    capturando los osciladores de Web Audio en las dos apps.
//  · Constructor en bucle: casillas, elegir acorde, vaciar con deshacer y «Banda».
//  · «Oír acorde» con un micrófono simulado que toca un acorde: la misma tonalidad en las dos apps.
//  · Navegación: cabecera, «Útiles» del móvil, ?vista=escalas, Atrás, y el looper (aún en la app actual).
// Se sirve en https://app.local (contexto seguro, para el micrófono). Uso: (cd app && npm run build) && node tools/qa/v3-scales.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-scales-'));
const ORIGIN = 'https://app.local';

// WAV de un acorde (notas con armónicos), 4 s a 48 kHz.
function chordWav(freqs, name) {
  const sr = 48000, n = sr * 4, buf = Buffer.alloc(44 + n * 2);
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

// Registra cada nota que suena: frecuencia inicial y momento (relativo al primer sonido del grupo).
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
// Las notas y acordes de la v3 suenan con la guitarra acústica (guitar.ts), que las apunta en __trasteoGuitar:
// cuentan como las del oscilador de la app clásica (mismo tono y momento).
const takeOsc = (page) => page.evaluate(() => {
  const g = (window.__trasteoGuitar || []).map((x) => ({ f: Math.round(x.f * 100) / 100, t: x.t, type: 'triangle' }));
  const all = [...window.__osc, ...g].sort((a, b) => a.t - b.t);
  window.__osc = []; window.__trasteoGuitar = []; return all.map((x) => `${x.type}:${x.f}@${x.t.toFixed(2)}`);
});

const legacyBoot = async (page, q = '?vista=escalas') => {
  await page.goto(`${ORIGIN}/Trasteo/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page, q = '?vista=escalas') => { await page.goto(`${ORIGIN}/Trasteo/v3/${q}`, { waitUntil: 'load' }); await page.waitForTimeout(900); };
// Estado visible de la pantalla, normalizado para comparar las dos apps.
const snap = (page) => page.evaluate(() => {
  // Sin espacios: en la app actual hay saltos de línea entre elementos (no se ven).
  const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ''));
  const clean = (h) => h.replace(/ onclick="[^"]*"/g, '').replace(/ data-key="[^"]*"/g, '');
  return {
    scale: document.getElementById('scale-diagram-container').innerHTML,
    notes: txt('#scale-notes-buttons button'),
    root: document.getElementById('scale-root').value, type: document.getElementById('scale-type').value,
    rootOpts: txt('#scale-root option'), typeOpts: txt('#scale-type option'),
    wheel: clean(document.getElementById('fifths-wheel-svg').innerHTML),
    summary: txt('#fifths-key-summary span'), family: txt('#fifths-family-chords button'),
    modeMajor: document.getElementById('fifths-mode-major').className, modeMinor: document.getElementById('fifths-mode-minor').className,
    slots: txt('#prog-slots-row button'), picker: txt('#prog-slot-picker button'),
    inst: ['guitar', 'piano', 'ukulele', 'bass'].map((k) => document.getElementById('sinst-' + k).className),
  };
});
// Los datos se preparan en una página vacía del mismo origen: la app actual guarda sus ajustes al cargar y
// pisaría los de la prueba.
const BLANK = `${ORIGIN}/Trasteo/v3/vacio`;
// Mismas notas (tipo y frecuencia) y en el mismo momento, con 0,02 s de margen (lo que tarda la medida).
const sameOsc = (a, b) => a.length === b.length && a.every((x, i) => {
  const [p, t] = x.split('@'), [q, u] = b[i].split('@');
  return p === q && Math.abs(Number(t) - Number(u)) <= 0.02;
});
const diff = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const clickKey = (page, key) => page.evaluate((k) => {
  const g = document.querySelector(`#fifths-wheel-svg g[data-key="${k}"]`) || [...document.querySelectorAll('#fifths-wheel-svg g')].find((x) => (x.getAttribute('onclick') || '').includes(`'${k}'`));
  g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}, key);

// Pasos que se repiten en las dos apps; tras cada uno se guarda el estado y lo que ha sonado.
async function script(page) {
  const out = [];
  // La guitarra de la v3 espera a sus muestras la primera vez: en los pasos que suenan se espera a que lo programado deje de crecer.
  const settle = async () => { let n = -1; for (let t = 0; t < 4000; t += 200) { const k = await page.evaluate(() => window.__osc.length + (window.__trasteoGuitar || []).length); if (k > 0 && k === n) return; n = k; await page.waitForTimeout(200); } };
  const step = async (name, fn) => { await fn(); await page.waitForTimeout(120); if (/tocar|nota/.test(name)) await settle(); out.push({ name, s: await snap(page), osc: await takeOsc(page) }); };
  await takeOsc(page);
  await step('inicio', async () => {});
  for (const [root, type, inst] of [['C', 'major', 'guitar'], ['F#', 'blues', 'guitar'], ['D#', 'minor', 'piano'], ['G', 'pent_major', 'ukulele'], ['A#', 'pent_minor', 'bass'], ['B', 'major', 'piano']]) {
    await step(`escala ${root} ${type} ${inst}`, async () => { await page.selectOption('#scale-root', root); await page.selectOption('#scale-type', type); await page.click('#sinst-' + inst); });
  }
  await step('tocar escala', () => page.click('button:has(#scales-play-label)'));
  await page.waitForTimeout(1600); await takeOsc(page);
  await step('nota 3', () => page.click('#scale-notes-buttons button >> nth=2'));
  for (const k of ['G', 'Em', 'F', 'C#m', 'A#', 'D#m']) await step(`círculo ${k}`, () => clickKey(page, k));
  await step('modo mayor', () => page.click('#fifths-mode-major'));
  await step('modo menor', () => page.click('#fifths-mode-minor'));
  await step('familia 2', () => page.click('#fifths-family-chords button >> nth=1'));
  await step('familia 5', () => page.click('#fifths-family-chords button >> nth=4'));
  await step('casilla 2', () => page.click('#prog-slots-row button >> nth=1'));
  await step('elige 4º', () => page.click('#prog-slot-picker button >> nth=3'));
  await step('casilla 3 y vaciar', async () => { await page.click('#prog-slots-row button >> nth=2'); await page.waitForTimeout(80); await page.click('#prog-slot-picker button:has-text("Vaciar")'); });
  await step('familia 1 (llena la vacía)', () => page.click('#fifths-family-chords button >> nth=0'));
  return out;
}

(async () => {
  const VIEWS = [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]];
  const errs = [];
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${chordWav([130.81, 164.81, 196, 261.63], 'do-mayor')}`, '--autoplay-policy=no-user-gesture-required'] });
  for (const [label, opts] of VIEWS) {
    const mobile = label === 'mobile';
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(AUDIO_SPY);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`${label}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${label}: ${m.text().slice(0, 160)}`); });
    await routes(page, SONGS);

    // ---------- Navegación ----------
    await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
    await v3Boot(page, '');
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Escalas y quintas' }).click(); }
    else await page.click('#scales-header-btn');
    await page.waitForTimeout(400);
    check(`${label}: ${mobile ? '«Útiles → Escalas y quintas»' : 'el botón de la cabecera'} abre las escalas de la v3 (?vista=escalas)`,
      page.url().endsWith('/Trasteo/v3/?vista=escalas') && await page.locator('#view-scales').isVisible(), page.url());
    if (mobile) check(`${label}: la barra inferior marca «Útiles»`, /bn-on/.test(await page.locator('#bottom-nav [data-bn="tools"]').getAttribute('class')));
    await page.click('[aria-label="Volver"]'); await page.waitForTimeout(250);
    check(`${label}: «Volver» regresa a la lista`, page.url().endsWith('/Trasteo/v3/') && !(await page.locator('#view-scales').count()), page.url());

    // ---------- Misma pantalla, mismo sonido: tema por defecto, otro tema + oscuro, y Do Re Mi ----------
    for (const [variant, prefs] of [['ámbar', {}], ['océano oscuro', { accentTheme: 'ocean', darkMode: true }], ['Do Re Mi', { notation: 'latin', accentTheme: 'violet' }]]) {
      await page.goto(BLANK); await page.evaluate((p) => { localStorage.clear(); localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); }, prefs);
      await legacyBoot(page); const L = await script(page);
      await v3Boot(page); const V = await script(page);
      const bad = L.map((l, i) => ({ step: l.name, keys: diff(l.s, V[i].s), osc: !sameOsc(l.osc, V[i].osc) ? { L: l.osc.slice(0, 8), V: V[i].osc.slice(0, 8) } : null }))
        .filter((x) => x.keys.length || x.osc);
      const nSound = L.reduce((n, l) => n + l.osc.length, 0);
      check(`${label} · ${variant}: ${L.length} pasos con la misma pantalla y las mismas ${nSound} notas que la app actual`, bad.length === 0 && nSound > 40,
        bad.slice(0, 2).map((x) => ({ ...x, sample: x.keys.length ? { L: String(L.find((l) => l.name === x.step).s[x.keys[0]]).slice(0, 300), V: String(V.find((v) => v.name === x.step).s[x.keys[0]]).slice(0, 300) } : null })));
      if (variant === 'Do Re Mi') check(`${label}: en Do Re Mi el círculo dice «Sol», «Mim»…`, /Sol/.test(V[0].s.wheel) && V.find((v) => v.name === 'círculo Em').s.summary[0] === 'Tónica:Mim', V.find((v) => v.name === 'círculo Em').s.summary);
    }

    // ---------- Constructor: «Banda» en bucle, y vaciar con deshacer ----------
    await page.goto(BLANK); await page.evaluate(() => localStorage.clear());
    const band = {};
    for (const app of ['legacy', 'v3']) {
      if (app === 'legacy') await legacyBoot(page); else await v3Boot(page);
      await takeOsc(page);
      await page.click('#prog-loop-btn'); await page.waitForTimeout(3100);
      const playing = await page.evaluate(() => [...document.querySelectorAll('#prog-slots-row button')].findIndex((b) => b.className.includes('bg-amber-500')));
      const btn = await page.locator('#prog-loop-btn').getAttribute('class');
      await page.click('#prog-loop-btn'); await page.waitForTimeout(1600);
      const osc = (await takeOsc(page)).map((x) => x.replace(/@.*/, '')).sort(); // mismas notas (dos acordes se solapan: el orden exacto no importa)
      await page.click('#prog-clear-btn'); await page.waitForTimeout(150);
      const cleared = await page.evaluate(() => [...document.querySelectorAll('#prog-slots-row button')].map((b) => b.textContent.trim()).join(','));
      const undo = page.locator(app === 'legacy' ? '#undo-toast button' : '[role=status] button');
      const undoText = (await undo.textContent()).trim();
      await undo.click(); await page.waitForTimeout(150);
      const restored = await page.evaluate(() => [...document.querySelectorAll('#prog-slots-row button')].map((b) => b.textContent.trim()).join(','));
      band[app] = { playing, rose: /bg-rose-600/.test(btn), osc, cleared, undoText, restored };
    }
    check(`${label}: «Banda» toca el bucle (3 acordes en 3 s, mismas notas; Do con su digitación de guitarra) y marca la casilla`, JSON.stringify(band.legacy) === JSON.stringify(band.v3) && band.v3.playing === 2 && band.v3.rose && band.v3.osc.length === 11, band);
    check(`${label}: «Limpiar» vacía el bucle y «Deshacer» lo recupera`, band.v3.cleared === '+,+,+,+' && band.v3.restored === 'C,G,Am,F', band.v3);

    // ---------- Nota pedal ----------
    await v3Boot(page); await takeOsc(page);
    await page.click('#scale-drone-btn'); await page.waitForTimeout(150);
    const droneOn = { pressed: await page.getAttribute('#scale-drone-btn', 'aria-pressed'), osc: await takeOsc(page) };
    await legacyBoot(page); await takeOsc(page);
    await page.click('#scale-drone-btn'); await page.waitForTimeout(150);
    const droneL = await takeOsc(page);
    check(`${label}: «Drone» suena igual (sierra en La1) y se marca`, droneOn.pressed === 'true' && sameOsc(droneOn.osc, droneL) && droneL[0] === 'sawtooth:110@0.00', { v3: droneOn, legacy: droneL });

    // ---------- «Oír acorde» con el micro (suena un Do mayor) ----------
    const hear = {};
    for (const app of ['legacy', 'v3']) {
      if (app === 'legacy') await legacyBoot(page); else await v3Boot(page);
      await clickKey(page, 'A'); await page.waitForTimeout(100);
      await page.click('#fifths-mic-btn'); await page.waitForTimeout(2500);
      hear[app] = await page.evaluate(() => ({ status: document.getElementById('fifths-mic-status')?.textContent.trim(), label: document.getElementById('fifths-mic-label').textContent.trim(),
        center: [...document.querySelectorAll('#fifths-wheel-svg text')].map((t) => t.textContent).slice(-2), root: document.getElementById('scale-root').value }));
      await page.click('#fifths-mic-btn'); await page.waitForTimeout(150);
      hear[app].off = await page.evaluate(() => ({ label: document.getElementById('fifths-mic-label').textContent.trim(), status: (() => { const el = document.getElementById('fifths-mic-status'); return !!el && !el.classList.contains('hidden'); })() }));
    }
    check(`${label}: «Oír acorde» reconoce el Do mayor igual que la app actual y se apaga`, JSON.stringify(hear.legacy) === JSON.stringify(hear.v3) && hear.v3.status === 'Acorde detectado: C' && hear.v3.root === 'C' && hear.v3.off.label === 'Oír acorde', hear);

    // ---------- Lo elegido se conserva al volver a entrar (como en la actual) ----------
    await v3Boot(page, '');
    await page.goto(`${ORIGIN}/Trasteo/v3/`); await page.waitForTimeout(700);
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Escalas y quintas' }).click(); } else await page.click('#scales-header-btn');
    await page.waitForTimeout(300);
    await page.selectOption('#scale-root', 'E'); await page.click('#sinst-bass');
    await page.click('[aria-label="Volver"]'); await page.waitForTimeout(200);
    if (mobile) { await page.click('#bottom-nav [data-bn="tools"]'); await page.waitForTimeout(300); await page.locator('#bn-sheet button', { hasText: 'Escalas y quintas' }).click(); } else await page.click('#scales-header-btn');
    await page.waitForTimeout(300);
    const kept = await page.evaluate(() => ({ root: document.getElementById('scale-root').value, bass: document.getElementById('sinst-bass').getAttribute('aria-pressed') }));
    check(`${label}: al salir y volver se conserva la escala elegida`, kept.root === 'E' && kept.bass === 'true', kept);
    if (mobile) await page.screenshot({ path: path.join(DIR, `escalas-${label}.png`), fullPage: true });

    // ---------- Looper: se abre el de la app actual ----------
    await page.click('#fifths-looper-box button');
    await page.waitForURL(/\/Trasteo\/\?vista=escalas/); await page.waitForTimeout(2300);
    check(`${label}: «Abrir el looper» lleva al looper de la app actual`, await page.locator('#fifths-looper-box #looper-rec-btn').isVisible(), page.url());
    await ctx.close();
  }
  await b.close();

  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 1500)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas · capturas en ${DIR}`);
  process.exit(bad.length ? 1 : 0);
})();
