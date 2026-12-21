// Detector de acordes por micrófono en Chromium, con el AnalyserNode y el micrófono del navegador (simulado con
// un WAV de guitarra real): start() con las restricciones pedidas, calibrateNoiseFloor(), evaluateTargetChord()
// en requestAnimationFrame y stop().
//  · Por acorde (C D E G A Am Em Dm): 6 rasgueos, uno por segundo → 6 aciertos, uno por rasgueo, separados ~1 s.
//  · El mismo audio con el acorde rival como objetivo (D↔Dm, A↔Am, E↔Em, C→Am, G→Em) → 0 aciertos.
//  · La calibración deja la puerta sobre el ruido de sala; stop() para el micrófono y cierra el AudioContext.
// Uso: node tools/qa/chord-detector.js   (necesita ffmpeg para generar los WAV)
const { chromium } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync } = require('child_process');
const sucrase = require(path.join(__dirname, '../../app/node_modules/sucrase'));

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trasteo-chords-'));
const CHORDS = ['C', 'D', 'E', 'G', 'A', 'Am', 'Em', 'Dm'];
const RIVAL = { C: 'Am', D: 'Dm', E: 'Em', G: 'Em', A: 'Am', Am: 'A', Em: 'E', Dm: 'D' };
execFileSync('npx', ['tsx', path.join(__dirname, 'chord-wav.ts'), DIR, ...CHORDS], { cwd: path.join(__dirname, '../../app'), stdio: 'inherit' });

const src = fs.readFileSync(path.join(__dirname, '../../app/src/audio/ChordDetector.ts'), 'utf8');
const js = sucrase.transform(src, { transforms: ['typescript'] }).code;
const HTML = `<!doctype html><button id="go">Jugar</button><script type="module">
import { ChordDetector } from './cd.js';
window.runTest = (target) => new Promise((resolve) => {
  document.getElementById('go').onclick = async () => {
    const d = new ChordDetector();
    await d.start();
    const cal = await d.calibrateNoiseFloor(1500);
    const ctx = d.audioContext, t0 = ctx.currentTime, hits = [], maxScore = { v: 0 }; let frames = 0;
    const loop = () => {
      const ev = d.evaluateTargetChord(target);
      frames++; if (ev.score > maxScore.v) maxScore.v = ev.score;
      if (ev.justHit) hits.push({ t: ev.timestamp - t0, at: ctx.currentTime - t0, q: ev.quality, score: ev.score, rival: ev.rivalChord + ' ' + ev.rivalScore.toFixed(2) });
      if (ctx.currentTime - t0 < 7) requestAnimationFrame(loop);
      else {
        const state = ctx.state; const tracks = d['stream'].getAudioTracks();
        const settings = tracks[0].getSettings();
        d.stop();
        resolve({ cal, hits, frames, maxScore: maxScore.v, state, sampleRate: ctx.sampleRate, settings, stopped: tracks.every((t) => t.readyState === 'ended'), running: d.running, closed: ctx.state });
      }
    };
    requestAnimationFrame(loop);
  };
});
</script>`;

const results = []; const check = (name, ok, extra) => { results.push({ name, ok: !!ok }); console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : '  ' + JSON.stringify(extra))); };

async function session(wav, target) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext(); await ctx.grantPermissions(['microphone'], { origin: 'https://app.local' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://app.local/**', (r) => r.request().url().endsWith('cd.js')
    ? r.fulfill({ contentType: 'text/javascript', body: js }) : r.fulfill({ contentType: 'text/html', body: HTML }));
  await page.goto('https://app.local/juego.html');
  const p = page.evaluate((t) => window.runTest(t), target);
  await page.click('#go');
  const res = await p; await b.close();
  return { ...res, errs };
}

(async () => {
  for (const ch of CHORDS) {
    const wav = path.join(DIR, ch + '.wav');
    const r = await session(wav, ch);
    const gaps = r.hits.slice(1).map((h, i) => h.t - r.hits[i].t);
    check(`${ch}: 6 aciertos, uno por rasgueo (${r.hits.length}; puntuación máx. ${r.maxScore.toFixed(2)}; ${r.hits.map((h) => h.q).join(',')})`, r.hits.length === 6, r.hits);
    check(`${ch}: rasgueos separados 1 s según timestamp (${gaps.map((g) => g.toFixed(3)).join(' ')})`, gaps.length === 5 && gaps.every((g) => Math.abs(g - 1) < 0.04), gaps);
    check(`${ch}: confirmación < 450 ms tras el rasgueo (${r.hits.map((h) => Math.round((h.at - h.t) * 1000)).join(' ')} ms)`, r.hits.every((h) => h.at - h.t < 0.45), r.hits);
    check(`${ch}: puerta calibrada sobre el ruido (${r.cal.noiseDb.toFixed(1)} → ${r.cal.gateDb.toFixed(1)} dB)`, r.cal.gateDb - r.cal.noiseDb >= 9.9 || r.cal.gateDb === -60, r.cal);
    check(`${ch}: micrófono sin cancelación de eco, supresión de ruido ni ganancia automática`, r.settings.echoCancellation === false && r.settings.noiseSuppression === false && r.settings.autoGainControl === false, r.settings);
    check(`${ch}: stop() para el micrófono y cierra el AudioContext`, r.stopped && !r.running, r);
    check(`${ch}: sin errores de JavaScript`, r.errs.length === 0, r.errs);
    const rv = await session(wav, RIVAL[ch]);
    check(`${ch} tocado, se espera ${RIVAL[ch]}: 0 aciertos (puntuación máx. ${rv.maxScore.toFixed(2)})`, rv.hits.length === 0, rv.hits);
  }
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} comprobaciones correctas`);
  process.exit(ok === results.length ? 0 : 1);
})();
