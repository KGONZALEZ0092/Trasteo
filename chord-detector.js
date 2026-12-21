// GENERADO por tools/legacy/build-chord-detector.mjs desde app/src/audio/ChordDetector.ts. No editar a mano.
(function () {
  var exports = {};
"use strict";Object.defineProperty(exports, "__esModule", {value: true});// Detector de acordes en tiempo real por micrófono, por VERIFICACIÓN DE HIPÓTESIS.
//
// El juego dice qué acorde espera («C», «Am»…) y el detector responde cuánto se parece lo que suena a ese
// acorde (similitud de coseno entre el cromagrama y una plantilla), con puerta de ruido calibrada,
// enmascarado del ataque de la púa e histéresis para no dar aciertos por un frame suelto.
//
// Sin dependencias: Web Audio API nativa. Todos los buffers se reservan una vez y se reutilizan en cada frame.
// La parte de DSP (de espectro a cromagrama y puntuación) son funciones puras exportadas, probadas sin navegador.

// ───────────────────────────── Tipos y configuración ─────────────────────────────


























































 const DEFAULT_OPTIONS = {
  fftSize: 4096,
  minHz: 75,
  maxHz: 1300,
  bassMaxHz: 330,
  bassWeight: 2,
  gateMarginDb: 10,
  minGateDb: -60,
  attackMaskMs: 50,
  onsetRiseDb: 6,
  onsetRefractoryMs: 100,
  requireOnset: true,
  onsetWindowMs: 700,
  goodThreshold: 0.72,
  perfectThreshold: 0.84,
  releaseMargin: 0.06,
  hitFrames: 3,
  minConfirmMs: 60,
  latencyOffsetMs: 0,
  greatWindowMs: 120,
  goodWindowMs: 220,
  inputGain: 1,
  peakRangeDb: 45,
  rivalMargin: 0.02,
  magnitudeExponent: 0.5,
  tuningCorrection: true,
}; exports.DEFAULT_OPTIONS = DEFAULT_OPTIONS;

// ───────────────────────────── Plantillas de acordes ─────────────────────────────

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Pesos de la plantilla: tónica > tercera > quinta; las notas fuera del acorde restan un poco. */
 const TEMPLATE_WEIGHTS = { root: 1, third: 0.8, fifth: 0.65, seventh: 0.55, outside: -0.08 }; exports.TEMPLATE_WEIGHTS = TEMPLATE_WEIGHTS;

const QUALITIES = {
  '': { third: 4, fifth: 7 },
  m: { third: 3, fifth: 7 },
  '7': { third: 4, fifth: 7, seventh: 10 },
  m7: { third: 3, fifth: 7, seventh: 10 },
  maj7: { third: 4, fifth: 7, seventh: 11 },
};

/** «C», «Am», «F#m», «Bb7», «Emaj7»… → { root (0-11), quality }. null si no se reconoce. */
 function parseChord(name) {
  const m = /^\s*([A-Ga-g])([#b]?)(m(?!aj)|maj7|m7|7)?\s*$/.exec(name.replace('♯', '#').replace('♭', 'b'));
  if (!m) return null;
  let q = m[3] || '';
  if (q === 'm' && /m7$/.test(name.trim())) q = 'm7';
  const root = (NOTE_INDEX[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  return { root, quality: q, name: NAMES[root] + q };
} exports.parseChord = parseChord;

/** Plantilla de 12 posiciones (C..B), normalizada L2. */
 function chordTemplate(name) {
  const p = parseChord(name);
  if (!p) throw new Error(`Acorde no soportado: ${name}`);
  const q = QUALITIES[p.quality];
  const t = new Float32Array(12).fill(exports.TEMPLATE_WEIGHTS.outside);
  t[p.root] = exports.TEMPLATE_WEIGHTS.root;
  t[(p.root + q.third) % 12] = exports.TEMPLATE_WEIGHTS.third;
  t[(p.root + q.fifth) % 12] = exports.TEMPLATE_WEIGHTS.fifth;
  if (q.seventh !== undefined) t[(p.root + q.seventh) % 12] = exports.TEMPLATE_WEIGHTS.seventh;
  return l2Normalize(t);
} exports.chordTemplate = chordTemplate;

// ───────────────────────────── DSP puro ─────────────────────────────

 function l2Normalize(v) {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  const n = Math.sqrt(s);
  if (n > 0) for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
} exports.l2Normalize = l2Normalize;

/** Similitud de coseno: cos θ = (a·b) / (|a|·|b|). Con a y b ya normalizados es el producto escalar.
 *  Se recorta a 0..1 (un valor negativo significa «nada que ver»). */
 function cosineSimilarity(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < 12; i++) { const x = a[i], y = b[i]; dot += x * y; na += x * x; nb += y * y; }
  if (na === 0 || nb === 0) return 0;
  return Math.max(0, Math.min(1, dot / Math.sqrt(na * nb)));
} exports.cosineSimilarity = cosineSimilarity;

/** RMS lineal de x[start..]: sqrt(Σx² / N). */
 function rmsOf(x, start = 0) {
  let s = 0;
  for (let i = start; i < x.length; i++) s += x[i] * x[i];
  return x.length > start ? Math.sqrt(s / (x.length - start)) : 0;
} exports.rmsOf = rmsOf;

 const toDb = (lin) => (lin > 0 ? 20 * Math.log10(lin) : -Infinity); exports.toDb = toDb;

/** Rango de bins de la FFT que cubren [minHz, maxHz]. Frecuencia del bin k: f = k · sampleRate / fftSize. */
 function binRange(sampleRate, fftSize, minHz, maxHz) {
  const hzPerBin = sampleRate / fftSize;
  return [Math.max(2, Math.floor(minHz / hzPerBin)), Math.min(fftSize / 2 - 2, Math.ceil(maxHz / hzPerBin))];
} exports.binRange = binRange;

/**
 * Espectro en dB (getFloatFrequencyData) → cromagrama de 12 clases, normalizado L2, escrito en `out`.
 *
 * Con fftSize 4096 a 48 kHz cada bin mide 11,7 Hz, más que un semitono por debajo de ~200 Hz (Mi2 = 82 Hz,
 * Fa2 = 87 Hz). Por eso no se reparte cada bin a ciegas: se buscan los PICOS espectrales y se afina su
 * frecuencia con interpolación parabólica sobre los dB de tres bins (a, b, c):
 *     p = ½ (a − c) / (a − 2b + c)        (desplazamiento en bins, −½..½)
 *     f = (k + p) · sampleRate / fftSize   amplitud ≈ b − ¼ (a − c) p   (dB)
 * Bin → nota:   midi = 69 + 12 · log2(f / 440) − afinación global,   clase = round(midi) mod 12.
 * Cada pico suma su amplitud comprimida (amplitud^magnitudeExponent, para que la tercera de una sola cuerda aguda
 * no desaparezca frente a los bajos) × una tolerancia de afinación (1 en el centro del semitono, 0 a ±50 cents)
 * × bassWeight si está entre minHz y bassMaxHz: la nota grave es lo que separa acordes que comparten notas
 * (C = C E G y Am = A C E; G = G B D y Em = E G B).
 */
 function spectrumToChroma(
  spectrumDb,
  sampleRate,
  fftSize,
  out,
  opts = exports.DEFAULT_OPTIONS,
) {
  out.fill(0);
  const [k0, k1] = binRange(sampleRate, fftSize, opts.minHz, opts.maxHz);
  let maxDb = -Infinity;
  for (let k = k0; k <= k1; k++) if (spectrumDb[k] > maxDb) maxDb = spectrumDb[k];
  if (!Number.isFinite(maxDb)) return out;
  const floorDb = maxDb - opts.peakRangeDb;
  const hzPerBin = sampleRate / fftSize;
  // 1) Picos refinados (frecuencia y amplitud lineal) en buffers reutilizados.
  const { freq, amp } = peakBuffers(k1 - k0 + 1);
  let n = 0;
  for (let k = k0; k <= k1; k++) {
    const b = spectrumDb[k];
    if (b < floorDb) continue;
    const a = spectrumDb[k - 1], c = spectrumDb[k + 1];
    if (!(b > a && b >= c)) continue; // solo máximos locales
    const den = a - 2 * b + c;
    const p = den !== 0 ? (0.5 * (a - c)) / den : 0;
    const f = (k + p) * hzPerBin;
    if (f < opts.minHz || f > opts.maxHz) continue;
    freq[n] = f;
    amp[n] = Math.pow(10, ((b - 0.25 * (a - c) * p) * opts.magnitudeExponent) / 20);
    n++;
  }
  // 2) Afinación global: media circular de la desviación de los picos respecto al semitono (pesada por amplitud).
  //    Una guitarra afinada entre sí pero 20-30 cents baja respecto a La 440 se corrige entera, sin que cada
  //    nota pierda peso por estar «entre dos semitonos».
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) {
    const m = 69 + 12 * Math.log2(freq[i] / 440);
    const ang = 2 * Math.PI * (m - Math.round(m));
    sx += amp[i] * Math.cos(ang); sy += amp[i] * Math.sin(ang);
  }
  const tuning = opts.tuningCorrection && n > 0 ? Math.atan2(sy, sx) / (2 * Math.PI) : 0; // semitonos, −0,5..0,5
  // 3) Cada pico suma a su clase de nota.
  for (let i = 0; i < n; i++) {
    const f = freq[i];
    const midi = 69 + 12 * Math.log2(f / 440) - tuning;
    const nearest = Math.round(midi);
    const dev = midi - nearest; // −0,5..0,5 semitonos
    const tune = 1 - (2 * dev) * (2 * dev); // 1 afinado, 0,84 a ±20 cents, 0 a ±50 cents
    let w = amp[i] * tune;
    if (f <= opts.bassMaxHz) w *= opts.bassWeight;
    out[((nearest % 12) + 12) % 12] += w;
  }
  return l2Normalize(out);
} exports.spectrumToChroma = spectrumToChroma;

let peakFreq = new Float32Array(0), peakAmp = new Float32Array(0);
function peakBuffers(n) {
  if (peakFreq.length < n) { peakFreq = new Float32Array(n); peakAmp = new Float32Array(n); }
  return { freq: peakFreq, amp: peakAmp };
}

/** Ventana de tiempo de un acierto respecto al momento esperado de la nota (ambos en segundos del AudioContext). */
 function judgeTiming(hitTime, noteTime, greatMs = 120, goodMs = 220) {
  const d = Math.abs(hitTime - noteTime) * 1000;
  return d <= greatMs ? 'great' : d <= goodMs ? 'good' : 'miss';
} exports.judgeTiming = judgeTiming;

// Plantillas rivales: las 24 tríadas mayores y menores, creadas una sola vez.
let RIVALS = null;
function rivals() {
  if (!RIVALS) {
    RIVALS = [];
    for (let r = 0; r < 12; r++) for (const q of ['', 'm']) RIVALS.push({ name: NAMES[r] + q, root: r, third: q ? 3 : 4, t: chordTemplate(NAMES[r] + q) });
  }
  return RIVALS;
}

/** Mejor rival del acorde esperado. No cuenta como rival la tríada contenida en el propio acorde (G para G7). */
 function bestRival(chroma, target) {
  const p = parseChord(target);
  const third = p ? QUALITIES[p.quality].third : -1;
  let chord = '', score = 0;
  for (const r of rivals()) {
    if (p && r.root === p.root && r.third === third) continue;
    const sc = cosineSimilarity(chroma, r.t);
    if (sc > score) { score = sc; chord = r.name; }
  }
  return { chord, score };
} exports.bestRival = bestRival;

// ───────────────────────────── Estado de frames (histéresis, puerta, ataque) ─────────────────────────────

/**
 * Lógica de decisión por frame, separada del audio para poder probarla con espectros simulados.
 * Recibe el RMS y el cromagrama ya calculados de un frame y decide score, acierto y calidad.
 */
 class HitTracker {
  gateDb;
   target = '';
   template = new Float32Array(12);
   streak = 0;
   streakStart = 0;
   confirmed = false;
   scoredThisStrum = false; // un solo justHit por rasgueo (o por cambio de acorde esperado)
   maskUntil = -Infinity;
   lastOnset = -Infinity;
   recentDb = new Float32Array(3).fill(-200); // RMS corto de los últimos frames, para ver subidas bruscas
   recentIdx = 0;

  constructor( opts) {;this.opts = opts;
    this.gateDb = opts.minGateDb;
  }

  setTarget(chord) {
    const p = parseChord(chord);
    if (!p) throw new Error(`Acorde no soportado: ${chord}`);
    if (p.name !== this.target) {
      this.target = p.name;
      this.template.set(chordTemplate(p.name));
      this.resetStreak();
      this.scoredThisStrum = false;
    }
    return this.target;
  }

  resetStreak() { this.streak = 0; this.confirmed = false; }

  /** Avanza un frame. `now` en segundos del AudioContext; `rms` de la ventana de análisis; `attackRms` de los
   *  últimos ~21 ms (reacciona antes al golpe). */
  step(now, rms, chroma, attackRms = rms) {
    const o = this.opts;
    const db = exports.toDb.call(void 0, rms);
    const aDb = Math.max(-200, exports.toDb.call(void 0, attackRms));
    // Ataque: el RMS corto sube onsetRiseDb sobre el mínimo de los últimos frames.
    let floor = Infinity;
    for (let i = 0; i < this.recentDb.length; i++) floor = Math.min(floor, this.recentDb[i]);
    this.recentDb[this.recentIdx] = aDb;
    this.recentIdx = (this.recentIdx + 1) % this.recentDb.length;
    if (aDb > this.gateDb && aDb - floor >= o.onsetRiseDb && (now - this.lastOnset) * 1000 >= o.onsetRefractoryMs) {
      this.lastOnset = now;
      this.maskUntil = now + o.attackMaskMs / 1000;
      // Rasgueo nuevo: racha nueva y puede volver a puntuar (aunque sea el mismo acorde).
      this.resetStreak();
      this.scoredThisStrum = false;
    }
    const base = { chord: this.target, rms, rmsDb: db, justHit: false, rivalChord: '', rivalScore: 0 };
    const latency = o.latencyOffsetMs / 1000;
    if (!(db > this.gateDb)) {
      this.resetStreak();
      return { ...base, score: 0, isHit: false, quality: 'none', timestamp: now - latency, state: 'silence' };
    }
    if (now < this.maskUntil) {
      return { ...base, score: 0, isHit: false, quality: 'none', timestamp: now - latency, state: 'attack' };
    }
    const score = cosineSimilarity(chroma, this.template);
    const rival = bestRival(chroma, this.target);
    let justHit = false;
    // Confirmar exige superar el umbral y al rival; una vez confirmado basta con no bajar de umbral − margen
    // (histéresis: así no parpadea cuando un acorde cercano, como E frente a Em, sube un momento).
    const fresh = !o.requireOnset || (now - this.lastOnset) * 1000 <= o.onsetWindowMs;
    const ok = this.confirmed
      ? score >= o.goodThreshold - o.releaseMargin
      : fresh && score >= o.goodThreshold && score >= rival.score + o.rivalMargin;
    if (ok) {
      if (this.streak === 0) this.streakStart = now;
      this.streak++;
      if (!this.confirmed && this.streak >= o.hitFrames && (now - this.streakStart) * 1000 >= o.minConfirmMs - 1e-6) {
        this.confirmed = true;
        justHit = !this.scoredThisStrum;
        this.scoredThisStrum = true;
      }
    } else {
      this.resetStreak();
    }
    // El rasgueo ocurrió en el último ataque detectado (cada ataque reinicia la racha, así que es el de esta nota)
    // o, si no se detectó ninguno en el último segundo (acorde que entra sin golpe claro), al empezar la racha.
    const strumAt = this.streakStart - this.lastOnset < 1 ? this.lastOnset : this.streakStart;
    const quality = this.confirmed ? (score >= o.perfectThreshold ? 'perfect' : 'good') : 'none';
    return { ...base, rivalChord: rival.chord, rivalScore: rival.score, justHit, score, isHit: this.confirmed, quality, timestamp: (this.streak ? strumAt : now) - latency, state: 'analyzing' };
  }
} exports.HitTracker = HitTracker;

// ───────────────────────────── Detector con micrófono ─────────────────────────────

 class ChordDetector {
   opts;
   ctx = null;
   ownsContext = false;
   stream = null;
   nodes = [];
   analyser = null;
   timeBuf = new Float32Array(0);
   freqBuf = new Float32Array(0);
   chroma = new Float32Array(12);
   tracker;
   unlockHandler = null;

  constructor(options = {},  externalContext) {;this.externalContext = externalContext;
    this.opts = { ...exports.DEFAULT_OPTIONS, ...options };
    this.tracker = new HitTracker(this.opts);
  }

  get audioContext() { return this.ctx; }
  get running() { return !!this.analyser; }
  get gateDb() { return this.tracker.gateDb; }
  set latencyOffsetMs(ms) { this.opts.latencyOffsetMs = ms; }

  /**
   * Pide el micrófono y arranca el análisis. LLÁMALO DESDE UN GESTO DEL USUARIO (tap/click): iOS y Chrome móvil
   * solo dejan arrancar el audio así. Si el contexto se suspende o iOS lo interrumpe (llamada, Siri), se
   * reanuda en el siguiente toque.
   */
  async start() {
    if (this.analyser) return;
    const AC = window.AudioContext || (window ).webkitAudioContext;
    this.ctx = this.externalContext ?? new AC({ latencyHint: 'interactive' });
    this.ownsContext = !this.externalContext;
    const ctx = this.ctx;
    // Desbloqueo: resume() + un buffer silencioso dentro del mismo gesto (necesario en iOS antiguos).
    try { await ctx.resume(); } catch { /* se reintenta al tocar */ }
    try {
      const silent = ctx.createBufferSource();
      silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      silent.connect(ctx.destination);
      silent.start(0);
    } catch { /* no crítico */ }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
    } catch (e) {
      this.teardownContext();
      throw e;
    }
    const src = ctx.createMediaStreamSource(this.stream);
    const gain = ctx.createGain();
    gain.gain.value = this.opts.inputGain;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = this.opts.fftSize;
    analyser.smoothingTimeConstant = 0.2; // algo de suavizado entre frames: estabiliza el croma sin emborronar cambios
    analyser.minDecibels = -110;
    analyser.maxDecibels = -10;
    // Salida muda hacia destination: WebKit no procesa nodos que no acaban en la salida.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    src.connect(gain); gain.connect(analyser); analyser.connect(mute); mute.connect(ctx.destination);
    this.nodes = [src, gain, analyser, mute];
    this.analyser = analyser;
    this.timeBuf = new Float32Array(analyser.fftSize);
    this.freqBuf = new Float32Array(analyser.frequencyBinCount);

    this.unlockHandler = () => { if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); };
    window.addEventListener('pointerdown', this.unlockHandler, true);
    window.addEventListener('keydown', this.unlockHandler, true);
    document.addEventListener('visibilitychange', this.unlockHandler);
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
  }

  /** Para el micrófono y libera los nodos. Se puede volver a llamar a start(). */
  stop() {
    if (this.unlockHandler) {
      window.removeEventListener('pointerdown', this.unlockHandler, true);
      window.removeEventListener('keydown', this.unlockHandler, true);
      document.removeEventListener('visibilitychange', this.unlockHandler);
      this.unlockHandler = null;
    }
    for (const n of this.nodes) { try { n.disconnect(); } catch { /* ya desconectado */ } }
    this.nodes = [];
    this.analyser = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.tracker.resetStreak();
    this.teardownContext();
  }

   teardownContext() {
    if (this.ctx && this.ownsContext) void this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  /** RMS del bloque actual (lineal). */
  readRms() {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.timeBuf);
    return rmsOf(this.timeBuf);
  }

  /**
   * Mide el ruido de fondo durante `durationMs` (pide al usuario que NO toque) y fija la puerta en
   * ruido + gateMarginDb. Usa la mediana del RMS para que un golpe suelto no la dispare. Devuelve la puerta en dB.
   */
  async calibrateNoiseFloor(durationMs = 1500) {
    if (!this.analyser || !this.ctx) throw new Error('Llama a start() antes de calibrar');
    const samples = [];
    const ctx = this.ctx;
    const end = ctx.currentTime + durationMs / 1000;
    const stepMs = (this.opts.fftSize / ctx.sampleRate) * 500; // medio bloque: ventanas solapadas
    while (ctx.currentTime < end) {
      samples.push(exports.toDb.call(void 0, this.readRms()));
      await new Promise((r) => setTimeout(r, stepMs));
      if (ctx.state !== 'running') break;
    }
    const finite = samples.filter(Number.isFinite).sort((a, b) => a - b);
    const noiseDb = finite.length ? finite[Math.floor(finite.length / 2)] : -100;
    this.tracker.gateDb = Math.max(this.opts.minGateDb, noiseDb + this.opts.gateMarginDb);
    return { noiseDb, gateDb: this.tracker.gateDb };
  }

  /** Fija la puerta a mano (p. ej. guardada de una calibración anterior). */
  setGateDb(db) { this.tracker.gateDb = db; }

  /**
   * Evalúa el frame actual contra el acorde esperado. Llamar una vez por frame del juego (requestAnimationFrame).
   * `currentTime` (s) permite pasar el reloj del juego si es el mismo AudioContext; por defecto ctx.currentTime.
   */
  evaluateTargetChord(targetChord, currentTime) {
    const chord = this.tracker.setTarget(targetChord);
    const now = currentTime ?? this.ctx?.currentTime ?? 0;
    if (!this.analyser || !this.ctx) {
      this.chroma.fill(0);
      return { chord, score: 0, isHit: false, justHit: false, quality: 'none', rivalChord: '', rivalScore: 0, rms: 0, rmsDb: -Infinity, chroma: this.chroma, timestamp: now, state: 'silence' };
    }
    const rms = this.readRms(); // también deja la forma de onda en timeBuf
    const tail = Math.min(this.timeBuf.length, Math.round(this.ctx.sampleRate * 0.021));
    const attackRms = rmsOf(this.timeBuf, this.timeBuf.length - tail);
    this.analyser.getFloatFrequencyData(this.freqBuf);
    spectrumToChroma(this.freqBuf, this.ctx.sampleRate, this.analyser.fftSize, this.chroma, this.opts);
    return { ...this.tracker.step(now, rms, this.chroma, attackRms), chroma: this.chroma };
  }

  /** Clasifica un acierto respecto al momento de la nota, con las ventanas configuradas (±120 / ±220 ms). */
  judge(hit, noteTime) {
    return judgeTiming(hit.timestamp, noteTime, this.opts.greatWindowMs, this.opts.goodWindowMs);
  }
} exports.ChordDetector = ChordDetector;

  window.TrasteoChord = exports;
})();
