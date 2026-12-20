// Bloque 7 (1ª parte): el afinador de la v3 frente al de la app actual (escritorio e iPhone 13).
//  · Con un micrófono simulado que «toca» notas (Chromium con un WAV como entrada de audio), las dos apps
//    deben mostrar la misma nota, el mismo consejo («sube», «baja», «afinada»), la misma cuerda resaltada
//    y el mismo verde.
//  · Sin micro: cuerdas de referencia (guitarra, ukelele, cromático), afinaciones alternativas y La de
//    referencia, que se guardan en las mismas claves y la otra app las lee.
//  · Permiso de micro: la explicación sale una vez, «Ahora no» no vuelve a preguntar en la sesión y, si
//    se permite, se recuerda (trasteo_mic_ok_v1, compartida con la app actual).
//  · Navegación: botón de la cabecera, ?vista=afinador y «Atrás».
// Se sirve en https://app.local (contexto seguro: sin él no hay micrófono).
// Uso: (cd app && npm run build) && node tools/qa/v3-tuner.js
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { routes } = require('./lib');

const SONGS = [{ id: 11, slug: 's1', artist: 'Prueba', title: 'Canción Uno', url: 'u1', raw_content: '[Am]Hola que [F]tal', submitted_by: null, submitted_by_id: null, hidden: false }];
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra }) }); };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-tuner-'));

// WAV de 4 s, 48 kHz, 16 bits: nota con armónicos, constante (el navegador la repite en bucle).
function wav(freq, name) {
  const sr = 48000, n = sr * 4, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const v = 0.35 * Math.sin(2 * Math.PI * freq * t) + 0.2 * Math.sin(2 * Math.PI * 2 * freq * t + 0.4) + 0.1 * Math.sin(2 * Math.PI * 3 * freq * t + 1.3);
    buf.writeInt16LE(Math.round(v * 32767 * 0.8), 44 + i * 2);
  }
  const f = path.join(DIR, name + '.wav'); fs.writeFileSync(f, buf); return f;
}
const det = (f, c) => f * Math.pow(2, c / 1200);
// Notas que suenan, con el modo del afinador en que se prueban.
const TONES = [
  { name: 'la2-menos20', freq: det(110, -20), mode: 'guitar' },
  { name: 'la2-mas2', freq: det(110, 2), mode: 'guitar' },
  { name: 're3-mas30', freq: det(146.832, 30), mode: 'guitar' },
  { name: 'mi4-menos70', freq: det(329.628, -70), mode: 'guitar' },
  { name: 'sol4-uke', freq: det(391.995, -12), mode: 'ukulele' },
  { name: 'la4-crom', freq: det(440, 12), mode: 'chromatic' },
  { name: 'fa3-crom', freq: det(174.614, -3), mode: 'chromatic' },
];

const read = (page) => page.evaluate(() => ({
  note: document.getElementById('tuner-note')?.textContent.trim(),
  status: document.getElementById('tuner-status')?.textContent.trim(),
  cents: document.getElementById('tuner-cents-badge')?.textContent.trim(),
  freq: parseFloat(document.getElementById('tuner-freq')?.textContent || '0'),
  inTune: document.getElementById('tuner-display-card')?.classList.contains('in-tune'),
  live: document.querySelector('#tuner-strings .tuner-live-string')?.dataset.l ?? null,
  mic: document.getElementById('tuner-mic-label')?.textContent.trim(),
}));
// Sin espacios: en la app actual hay saltos de línea entre los elementos (no se ven: van en flex).
const strings = (page) => page.evaluate(() => [...document.querySelectorAll('#tuner-strings button')].map((b) => b.textContent.replace(/\s+/g, '')));
const legacyBoot = async (page, q = '') => {
  await page.goto('https://app.local/Trasteo/' + q, { waitUntil: 'load' }); await page.waitForTimeout(2300);
  await page.evaluate(() => document.getElementById('trasteo-intro-overlay')?.remove());
};
const v3Boot = async (page, q = '') => { await page.goto('https://app.local/Trasteo/v3/' + q, { waitUntil: 'load' }); await page.waitForTimeout(900); };
const setMode = (page, m) => page.click('#tmode-' + m);

async function launch(wavFile, fakeUi = true) {
  return chromium.launch({ args: [
    ...(fakeUi ? ['--use-fake-ui-for-media-stream'] : []),
    '--use-fake-device-for-media-stream', ...(wavFile ? [`--use-file-for-fake-audio-capture=${wavFile}`] : []),
    '--autoplay-policy=no-user-gesture-required',
  ] });
}
async function newPage(b, opts, errs, grant) {
  // Sin service worker: la app actual registraría sw.js, que el navegador pediría fuera de la prueba.
  const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, serviceWorkers: 'block' });
  if (grant) await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await routes(page, SONGS);
  return { ctx, page };
}

(async () => {
  const VIEWS = [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]];
  const errs = [];

  // ---------- Con micrófono: misma lectura en las dos apps ----------
  for (const tone of TONES) {
    const b = await launch(wav(tone.freq, tone.name));
    for (const [label, opts] of tone.name === 'la2-menos20' ? VIEWS : [VIEWS[0]]) {
      const { ctx, page } = await newPage(b, opts, errs, true);
      await page.goto('https://app.local/Trasteo/'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('trasteo_mic_ok_v1', '1'); });
      const out = {};
      for (const app of ['legacy', 'v3']) {
        if (app === 'legacy') await legacyBoot(page, '?vista=afinador'); else await v3Boot(page, '?vista=afinador');
        await page.waitForTimeout(400);
        if (tone.mode !== 'guitar') await setMode(page, tone.mode);
        await page.waitForTimeout(2200);
        // Varias lecturas: la nota es estable, se compara la última
        out[app] = await read(page);
      }
      const L = out.legacy, V = out.v3;
      const same = L.note === V.note && L.status === V.status && L.inTune === V.inTune && L.live === V.live && Math.abs(L.freq - V.freq) <= 0.3
        && Math.abs(parseInt(L.cents) - parseInt(V.cents)) <= 1 && L.mic === 'ON' && V.mic === 'ON';
      check(`${label}: ${tone.name} (${tone.freq.toFixed(2)} Hz) se lee igual que en la app actual`, same, out);
      if (tone.name === 'la2-menos20') check(`${label}: ${tone.name}: «5ª cuerda · sube», La2 resaltada, sin verde`, /^5ª cuerda · sube \(aprieta\) -2\d¢$/.test(V.status) && V.note === 'A2' && V.live === 'A2' && !V.inTune, V);
      if (tone.name === 'la2-mas2') check(`${label}: ${tone.name}: afinada (verde y «OK!»)`, V.inTune && V.status === 'OK!', V);
      if (tone.name === 'mi4-menos70') check(`${label}: ${tone.name}: «muy baja: sube bastante»`, /1ª cuerda · muy baja: sube bastante/.test(V.status), V);
      if (tone.name === 'la4-crom') check(`${label}: ${tone.name}: cromático La4 «baja +12¢»`, V.note === 'A4' && /^baja \+1[12]¢$/.test(V.status) && V.live === null, V);
      if (tone.name === 'sol4-uke') check(`${label}: ${tone.name}: ukelele, cuerda 1 (Sol4)`, V.live === 'G4' && /^Cuerda 1 · sube/.test(V.status), V);
      if (tone.name === 'la2-menos20') {
        // Apagar el micro: vuelve al texto de reposo (el mismo en las dos)
        await page.click('#tuner-mic-btn'); await page.waitForTimeout(200);
        const off = await read(page);
        check(`${label}: apagar el micro vuelve a reposo`, off.mic === 'Mic' && off.note === '--' && off.status === 'Pulsa una cuerda o activa el micrófono', off);
        // Notación latina: la nota se escribe Do Re Mi en las dos apps
        await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('trasteo_prefs_v1') || '{}'); p.notation = 'latin'; localStorage.setItem('trasteo_prefs_v1', JSON.stringify(p)); });
        await v3Boot(page, '?vista=afinador'); await page.waitForTimeout(2200);
        const lat = await read(page);
        await legacyBoot(page, '?vista=afinador'); await page.waitForTimeout(2200);
        const latL = await read(page);
        check(`${label}: notación latina («La2») igual que la app actual`, lat.note === 'La2' && latL.note === lat.note, { lat, latL });
      }
      await ctx.close();
    }
    await b.close();
  }

  // ---------- Sin micrófono: cuerdas, afinaciones, referencia, permiso y navegación ----------
  const b = await launch(wav(det(110, -20), 'nav'));
  for (const [label, opts] of VIEWS) {
    const { ctx, page } = await newPage(b, opts, errs, false);
    await page.goto('https://app.local/Trasteo/'); await page.evaluate(() => localStorage.clear());
    const mobile = label === 'mobile';

    // Botón de la cabecera (escritorio) o barra inferior (móvil)
    await v3Boot(page);
    if (mobile) await page.click('#bottom-nav [data-bn="tuner"]'); else await page.click('#tuner-header-btn');
    await page.waitForTimeout(400);
    check(`${label}: el botón del afinador abre el de la v3 (?vista=afinador)`, page.url().endsWith('/Trasteo/v3/?vista=afinador') && await page.locator('#view-tuner').isVisible(), page.url());
    // Permiso: explicación, «Ahora no» y nada más en esta sesión
    const popup = await page.locator('#mic-permission-modal').isVisible();
    check(`${label}: al entrar sin permiso explica el micro antes de pedirlo`, popup && /afinador te escucha/.test(await page.locator('#mic-permission-modal').textContent()));
    await page.click('#mic-perm-later'); await page.waitForTimeout(150);
    check(`${label}: «Ahora no» cierra sin encender el micro`, !(await page.locator('#mic-permission-modal').count()) && (await read(page)).mic === 'Mic');
    await page.click('[aria-label="Volver"]'); await page.waitForTimeout(250);
    check(`${label}: «Volver» regresa a la lista y limpia la dirección`, page.url().endsWith('/Trasteo/v3/') && await page.locator('#song-list, main').first().isVisible(), page.url());
    await page.goBack(); await page.waitForTimeout(150); await page.goForward(); await page.waitForTimeout(250);
    await page.goto('https://app.local/Trasteo/v3/?vista=afinador'); await page.waitForTimeout(900);
    check(`${label}: ?vista=afinador abre el afinador y no vuelve a preguntar en la sesión`, await page.locator('#view-tuner').isVisible() && !(await page.locator('#mic-permission-modal').count()));
    await page.goBack(); await page.waitForTimeout(300);
    check(`${label}: «Atrás» del navegador desde ?vista=afinador vuelve a la lista de la v3`, page.url().endsWith('/Trasteo/v3/') && !(await page.locator('#view-tuner').count()), page.url());
    await page.goForward(); await page.waitForTimeout(300);

    // Mic con el botón (el usuario acepta el aviso del navegador): se enciende y se recuerda para las dos apps
    await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
    await page.click('#tuner-mic-btn'); await page.waitForTimeout(1500);
    const on = await read(page);
    const remembered = await page.evaluate(() => localStorage.getItem('trasteo_mic_ok_v1'));
    check(`${label}: el botón Mic enciende el micro y lo recuerda (trasteo_mic_ok_v1)`, on.mic === 'ON' && remembered === '1' && on.note === 'A2', { on, remembered });
    await page.click('#tuner-mic-btn'); await page.waitForTimeout(150);

    // Cuerdas de referencia en los tres modos y con afinaciones alternativas
    const v3s = {}, legs = {};
    for (const m of ['guitar', 'ukulele', 'chromatic']) { await setMode(page, m); await page.waitForTimeout(80); v3s[m] = { strings: await strings(page), tuningRow: await page.locator('#tuner-tuning-select').count() }; }
    await setMode(page, 'guitar');
    for (let i = 0; i < 2; i++) await page.click('[aria-label="Subir referencia"]');
    await page.selectOption('#tuner-tuning-select', 'dropD'); await page.waitForTimeout(80);
    v3s.dropD = await strings(page);
    v3s.idle = (await read(page)).status;
    v3s.sub = await page.locator('#tuner-subtitle').textContent();
    v3s.stored = await page.evaluate(() => [localStorage.getItem('trasteo_tuning_v1'), localStorage.getItem('trasteo_tuner_ref_v1')]);
    await page.click('#tuner-strings button >> nth=0'); await page.waitForTimeout(100);
    v3s.ref = await read(page);
    // La app actual lee lo que guardó la v3
    await legacyBoot(page, '?vista=afinador'); await page.waitForTimeout(500);
    await page.evaluate(() => document.getElementById('mic-permission-modal')?.remove());
    // La app actual enciende sola el micro (la v3 guardó el permiso): se apaga para pulsar la cuerda.
    if ((await read(page)).mic === 'ON') { await page.click('#tuner-mic-btn'); await page.waitForTimeout(150); }
    legs.dropD = await strings(page);
    legs.select = await page.inputValue('#tuner-tuning-select');
    legs.sub = await page.locator('#tuner-subtitle').textContent();
    await page.click('#tuner-strings button >> nth=0'); await page.waitForTimeout(100);
    legs.ref = await read(page);
    await page.selectOption('#tuner-tuning-select', 'standard'); await page.click('#tmode-guitar');
    for (let i = 0; i < 2; i++) await page.evaluate(() => changeTunerRef(-1));
    for (const m of ['guitar', 'ukulele', 'chromatic']) { await setMode(page, m); await page.waitForTimeout(80); legs[m] = { strings: await strings(page), tuningRow: await page.evaluate(() => !document.getElementById('tuner-tuning-row').classList.contains('hidden') ? 1 : 0) }; }
    check(`${label}: mismas cuerdas de referencia en guitarra, ukelele y cromático`,
      ['guitar', 'ukulele', 'chromatic'].every((m) => JSON.stringify(v3s[m]) === JSON.stringify(legs[m])), { v3s, legs });
    check(`${label}: Drop D y La = 442 Hz se guardan y la app actual los lee igual`,
      JSON.stringify(v3s.dropD) === JSON.stringify(legs.dropD) && legs.select === 'dropD' && v3s.stored.join() === 'dropD,442' && v3s.sub === legs.sub && /^6ªD273\.\dHz$/.test(v3s.dropD[0]),
      { v3: v3s.dropD, leg: legs.dropD, select: legs.select, stored: v3s.stored, sub: [v3s.sub, legs.sub] });
    check(`${label}: texto de reposo con afinación y referencia`, v3s.idle === 'Pulsa una cuerda o activa el micrófono · Afinación: Drop D (Re La Re Sol Si Mi) · La = 442 Hz', v3s.idle);
    check(`${label}: pulsar una cuerda: misma nota, frecuencia y texto que la app actual`,
      v3s.ref.note === legs.ref.note && v3s.ref.status === legs.ref.status && v3s.ref.cents === legs.ref.cents && v3s.ref.freq === legs.ref.freq, { v3: v3s.ref, leg: legs.ref });
    // Y al revés: lo que deja la app actual lo lee la v3
    await v3Boot(page, '?vista=afinador');
    const back = await strings(page);
    check(`${label}: la v3 lee la afinación y la referencia que deja la app actual`, JSON.stringify(back) === JSON.stringify(legs.guitar.strings), { back, leg: legs.guitar.strings });
    if (mobile) await page.screenshot({ path: path.join(DIR, `tuner-${label}.png`) });
    await ctx.close();
  }
  await b.close();

  check('sin errores de JavaScript', errs.length === 0, errs.slice(0, 8));
  const bad = results.filter((r) => !r.ok);
  results.forEach((r) => console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n   ' + JSON.stringify(r.extra).slice(0, 900)}`));
  console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas · capturas en ${DIR}`);
  process.exit(bad.length ? 1 : 0);
})();
