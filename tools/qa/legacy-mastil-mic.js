// App clásica: «Destreza en el Mástil» (modo acordes) con el detector de acordes de la v3 (chord-detector.js).
//  · Micrófono simulado: 2 s de ruido de sala y 14 rasgueos de guitarra real (muestras CC0), uno por segundo.
//    Acordes del juego: G D Em C Am. También suenan A, E y Dm, que no están en el juego.
//  · Cada rasgueo de un acorde del juego debe dar su carril; uno de fuera, «fallo» (-1) o nada; nunca otro carril.
//  · Para medir solo el reconocimiento se vacían las notas que el juego espera (el código anterior las favorecía).
//  · Se compara con el método anterior (sin window.TrasteoChord) sobre el mismo audio.
// Uso: node tools/qa/legacy-mastil-mic.js   (necesita ffmpeg para generar el audio)
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const os = require('os');
const { execFileSync } = require('child_process');
const { routes, ROOT } = require('./lib');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-mastil-'));
const POOL = ['G', 'D', 'Em', 'C', 'Am'];
const SEQ = ['G', 'D', 'Em', 'C', 'Am', 'A', 'E', 'Dm', 'G', 'Em', 'C', 'D', 'Am', 'E'];
const FIRST = 2.0, GAP = 1.0;
execFileSync('npx', ['tsx', '../tools/qa/chord-wav.ts', DIR, '--seq', 'secuencia', ...SEQ], { cwd: path.join(ROOT, 'app'), stdio: 'inherit' });
const WAV = path.join(DIR, 'secuencia.wav');
const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok, ...(ok ? {} : { extra: JSON.stringify(extra) }) }); };

async function run(useDetector) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${WAV}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ serviceWorkers: 'block' });
  await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await routes(page, []);
  await page.goto('https://app.local/Trasteo/'); await page.waitForTimeout(1500);
  const r = await page.evaluate(async ({ POOL, useDetector }) => {
    document.getElementById('trasteo-intro-overlay')?.remove();
    const hasDetector = !!window.TrasteoChord;
    if (!useDetector) delete window.TrasteoChord;
    micAutoStart = () => {}; // el micrófono lo abre la prueba, para saber cuándo empieza el audio
    openGuitarHeroGame();
    setGameItemMode('chords');
    await new Promise((res) => setTimeout(res, 300)); // el juego recalcula sus carriles en el siguiente fotograma
    ghPool = POOL.map((label, lane) => ({ lane, label, isChord: true }));
    const calls = [];
    ghHitAt = (lane, t, opts) => { if (opts && opts.mic) calls.push({ lane, label: lane >= 0 ? ghPool[lane].label : null, t }); };
    toggleGuitarHeroLoop();
    const clear = setInterval(() => { ghNotes.length = 0; }, 10);
    await toggleGuitarHeroMic();
    const micStart = ghNow();
    const grace = ghMicGrace();
    await new Promise((res) => setTimeout(res, 17500));
    clearInterval(clear);
    const poolKept = ghPool.map((p) => p.label).join(' ') === POOL.join(' ');
    const lat = ghMicLatency;
    stopGuitarHeroMic(); stopGuitarHeroLoop();
    return { hasDetector, poolKept, grace, lat, calls: calls.map((c) => ({ ...c, rel: c.t + lat - micStart })) };
  }, { POOL, useDetector });
  await b.close();
  // Rasgueo al que corresponde cada decisión (uno por segundo desde los 2 s)
  const per = SEQ.map(() => []);
  for (const c of r.calls) { const k = Math.round((c.rel - FIRST) / GAP); if (k >= 0 && k < SEQ.length) per[k].push(c); }
  return { ...r, per, errs };
}

(async () => {
  const neu = await run(true);
  const old = await run(false);
  const verdict = (per) => per.map((cs, k) => {
    const ch = SEQ[k], inPool = POOL.includes(ch);
    const lanes = cs.map((c) => c.label || 'fallo');
    const right = inPool ? (cs.length === 1 && cs[0].label === ch) : cs.every((c) => c.lane === -1);
    const wrongLane = cs.some((c) => c.lane >= 0 && c.label !== ch);
    return { ch, inPool, lanes, right, wrongLane };
  });
  const vn = verdict(neu.per), vo = verdict(old.per);
  console.log('Rasgueo  nuevo            anterior');
  vn.forEach((v, k) => console.log(`${String(k + 1).padStart(2)} ${v.ch.padEnd(3)} ${v.inPool ? '(juego)' : '(fuera)'}  ${(v.lanes.join(',') || '—').padEnd(16)} ${vo[k].lanes.join(',') || '—'}`));
  const sum = (vv) => ({ aciertos: vv.filter((v) => v.inPool && v.right).length, deJuego: vv.filter((v) => v.inPool).length, carrilEquivocado: vv.filter((v) => v.wrongLane).length });
  console.log('nuevo:', JSON.stringify(sum(vn)), ' anterior:', JSON.stringify(sum(vo)));
  check('La clásica carga el detector (window.TrasteoChord)', neu.hasDetector);
  check('El juego usa los acordes de la prueba durante toda la partida', neu.poolKept && old.poolKept);
  check('Cada acorde del juego se reconoce en su carril, una sola vez', vn.filter((v) => v.inPool).every((v) => v.right), vn.filter((v) => v.inPool && !v.right));
  check('Los acordes que no están en el juego nunca marcan otro carril', vn.filter((v) => !v.inPool).every((v) => v.right), vn.filter((v) => !v.inPool && !v.right));
  check('Nunca se marca un carril equivocado', vn.every((v) => !v.wrongLane));
  check('Nada fuera de los rasgueos', neu.calls.length === neu.per.reduce((a, cs) => a + cs.length, 0), neu.calls);
  check('Con micrófono, el fallo por nota pasada espera a la decisión (≥ 0,4 s)', neu.grace >= 0.4 + neu.lat, neu.grace);
  check('El método anterior sigue funcionando sin el detector', old.calls.length > 0, old.calls.length);
  check('Sin errores de JavaScript', neu.errs.length === 0 && old.errs.length === 0, [...neu.errs, ...old.errs]);
  for (const r of results) console.log(r.ok ? '✓' : '✗', r.name, r.ok ? '' : r.extra || '');
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);
})();
