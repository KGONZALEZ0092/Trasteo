// Sonido básico de la app actual (ensureAudio, getStudioBus, playAcousticString, playChordAudio): una onda
// triangular con ataque y caída. El motor con instrumentos reales llegará en la Fase 4.
import { noteToFreq } from '../music/notes';

let ctx: AudioContext | null = null;
let bus: { ctx: AudioContext; input: GainNode } | null = null;

export function ensureAudio(): AudioContext | null {
  if (ctx && (ctx.state as string) === 'closed') ctx = null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) { ctx = new Ctor(); watchAudio(ctx); }
  }
  // En iPhone, al cambiar de app el audio queda «interrupted» (no «suspended»): hay que reanudarlo igual.
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
  return ctx;
}

/** Al volver a la app (o tras una llamada, Siri…), el audio puede quedarse parado. En iPhone, tras un rato en
 *  segundo plano, el audio puede incluso decir que está «running» y no sonar nada. Por eso, si la app ha estado
 *  oculta más de unos segundos, en el primer toque al volver se crea un audio nuevo (dentro del propio toque, que
 *  es lo que iOS exige para desbloquearlo). Los sonidos se vuelven a preparar solos para el audio nuevo. */
const STALE_MS = 8000;
let needsRevive = false;
let hiddenAt = 0;
let stale = false;
let watching = false;
function watchAudio(c: AudioContext) {
  c.addEventListener('statechange', () => { if (c === ctx && c.state !== 'running') needsRevive = true; });
  if (watching) return; watching = true;
  const onVis = () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); needsRevive = true; return; }
    if (hiddenAt && Date.now() - hiddenAt > STALE_MS) stale = true;
    revive(false);
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', () => { hiddenAt = Date.now(); needsRevive = true; });
  window.addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted || (hiddenAt && Date.now() - hiddenAt > STALE_MS)) stale = true; revive(false); });
  const onGesture = () => revive(true);
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('touchend', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
}
function unlock(c: AudioContext) {
  void c.resume().catch(() => {});
  // Un sonido vacío dentro del toque desbloquea el audio en iOS.
  try { const b = c.createBuffer(1, 1, c.sampleRate); const src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(); } catch { /* nada */ }
}
function replaceContext() {
  const old = ctx; ctx = null; bus = null;
  if (old) void old.close().catch(() => {});
  const c = ensureAudio(); if (c) unlock(c);
}
function revive(gesture: boolean) {
  const c = ctx; if (!c) return;
  if (!gesture) { if (needsRevive || c.state !== 'running') void c.resume().catch(() => {}); return; }
  if (stale) { stale = false; needsRevive = false; replaceContext(); return; }
  if (!needsRevive && c.state === 'running') return;
  unlock(c);
  needsRevive = false;
  window.setTimeout(() => {
    if (ctx === c && c.state !== 'running') { void c.close().catch(() => {}); ctx = null; bus = null; }
  }, 400);
}

function studioBus(c: AudioContext) {
  if (bus && bus.ctx === c) return bus;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.85, c.currentTime);
  gain.connect(c.destination);
  bus = { ctx: c, input: gain };
  return bus;
}

/** Entrada del bus de salida (para sonidos propios, como la nota pedal de Escalas). */
export function studioInput(c: AudioContext): GainNode { return studioBus(c).input; }

export function playAcousticString(freq: number, duration = 0.8, delay = 0, velocity = 0.12): void {
  const c = ensureAudio();
  if (!c) return;
  const b = studioBus(c);
  const now = c.currentTime + Math.max(0, delay);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(Math.max(32, Math.min(4200, freq)), now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(velocity, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(b.input);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

/** playChordAudio: con guitarra suena la digitación elegida; con otros instrumentos, las notas del acorde. */
// playChord / playChordAudio están en chordSound.ts (suenan con la guitarra acústica de guitar.ts).

// ---------- Percusión de los ritmos (playGameDrum / getNoiseBuffer de index.html) ----------
let noiseBufferCache: AudioBuffer | null = null;
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === c.sampleRate) return noiseBufferCache;
  const buf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBufferCache = buf;
  return buf;
}
export function playGameDrum(kind: 'snare' | 'hihat' | 'chuck' = 'snare', delay = 0, velocity = 0.1, dest?: AudioNode): AudioScheduledSourceNode[] {
  const c = (dest?.context as AudioContext | undefined) ?? ensureAudio();
  if (!c) return [];
  const nodes: AudioScheduledSourceNode[] = [];
  const input = dest ?? studioInput(c);
  const now = c.currentTime + Math.max(0, delay);
  const noise = c.createBufferSource();
  noise.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  let dur = 0.12;
  if (kind === 'hihat') {
    filter.type = 'highpass'; filter.frequency.setValueAtTime(7000, now); dur = 0.045;
  } else if (kind === 'chuck') {
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(1800, now); filter.Q.setValueAtTime(0.8, now); dur = 0.06;
  } else {
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(2200, now); filter.Q.setValueAtTime(0.7, now); dur = 0.14;
    const body = c.createOscillator(), bodyGain = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(190, now);
    bodyGain.gain.setValueAtTime(velocity * 0.6, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    body.connect(bodyGain); bodyGain.connect(input);
    body.start(now); body.stop(now + 0.12);
    nodes.push(body);
  }
  gain.gain.setValueAtTime(velocity, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  noise.connect(filter); filter.connect(gain); gain.connect(input);
  noise.start(now); noise.stop(now + dur + 0.02);
  nodes.push(noise);
  return nodes;
}
/** playDrumHit('kick'): bombo de la banda del Mástil (seno de 120 a 46 Hz). */
export function playKick(delay = 0, velocity = 0.14): void {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime + Math.max(0, delay);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, now);
  osc.frequency.exponentialRampToValueAtTime(46, now + 0.12);
  gain.gain.setValueAtTime(velocity, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  osc.connect(gain);
  gain.connect(studioInput(c));
  osc.start(now);
  osc.stop(now + 0.22);
}
/** playBassNote: bajo de la banda del Mástil (seno en la 2.ª octava). */
export function playBassNote(note: string, duration = 0.45, delay = 0, velocity = 0.18): void {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime + Math.max(0, delay);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(36, Math.min(280, noteToFreq(note, 2))), now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(velocity, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(studioInput(c));
  osc.start(now);
  osc.stop(now + duration + 0.04);
}
/** lpClick: el «clic» de la cuenta atrás (va directo a la salida, como en la actual). */
export function playClick(at: number, accent: boolean): void {
  const c = ensureAudio();
  if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.value = accent ? 1760 : 1320;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.14, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + 0.06);
}

// ---------- Cuerda pulsada (Karplus-Strong) ----------
// La onda triangular de playAcousticString apenas tiene armónicos: en el altavoz de un móvil, que casi no
// reproduce por debajo de 300 Hz, las cuerdas graves de un rasgueo no se oyen y solo queda la percusión.
// Esta cuerda pulsada se sintetiza (sin samples, sin licencias): ruido filtrado que recircula por una línea de
// retardo de un periodo. Suena a cuerda y tiene armónicos audibles en cualquier altavoz.
const pluckCache = new Map<string, AudioBuffer>();

/** Muestras de una cuerda pulsada, normalizadas a pico 1. Exportado para las pruebas. */
export function karplusStrong(freq: number, sampleRate: number, seconds: number, rand: () => number = Math.random): Float32Array {
  const len = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(len);
  const period = Math.max(2, Math.round(sampleRate / Math.max(30, freq)));
  // Excitación: ruido suavizado (púa media) para que no suene metálico.
  const ring = new Float32Array(period);
  let prev = 0;
  for (let i = 0; i < period; i++) { const r = rand() * 2 - 1; prev = prev * 0.45 + r * 0.55; ring[i] = prev; }
  // Caída: las cuerdas graves sostienen más que las agudas, como en una guitarra.
  const decay = Math.min(0.9985, 0.996 + (110 / Math.max(110, freq)) * 0.0025);
  let idx = 0, peak = 0;
  for (let n = 0; n < len; n++) {
    const a = ring[idx]!, b = ring[(idx + 1) % period]!;
    const y = decay * 0.5 * (a + b);
    out[n] = a;
    ring[idx] = y;
    idx = (idx + 1) % period;
    const m = Math.abs(a); if (m > peak) peak = m;
  }
  if (peak > 0) for (let n = 0; n < len; n++) out[n]! /= peak;
  return out;
}

export function karplusStrongBuffer(c: BaseAudioContext, freq: number): AudioBuffer { return pluckBuffer(c, freq); }
export function noiseBuffer(c: BaseAudioContext): AudioBuffer { return getNoiseBuffer(c as AudioContext); }
function pluckBuffer(c: BaseAudioContext, freq: number): AudioBuffer {
  const key = `${c.sampleRate}:${Math.round(freq * 10)}`;
  let buf = pluckCache.get(key);
  if (!buf) {
    buf = c.createBuffer(1, Math.floor(c.sampleRate * 1.6), c.sampleRate);
    buf.getChannelData(0).set(karplusStrong(freq, c.sampleRate, 1.6));
    pluckCache.set(key, buf);
  }
  return buf;
}

/** Ganancia de una cuerda pulsada respecto a la velocidad de playAcousticString (misma escala de velocidades). */
export const PLUCK_GAIN = 0.9;

/** Cuerda pulsada con la misma firma que playAcousticString. `target` permite renderizar sin altavoz (pruebas). */
export function playPluckedString(freq: number, duration = 0.8, delay = 0, velocity = 0.12, target?: { ctx: BaseAudioContext; out: AudioNode }): void {
  const c = target?.ctx ?? ensureAudio();
  if (!c) return;
  const dest = target?.out ?? studioBus(c as AudioContext).input;
  const now = c.currentTime + Math.max(0, delay);
  const src = c.createBufferSource();
  src.buffer = pluckBuffer(c, Math.max(32, Math.min(4200, freq)));
  const gain = c.createGain();
  gain.gain.setValueAtTime(velocity * PLUCK_GAIN, now);
  gain.gain.setValueAtTime(velocity * PLUCK_GAIN, now + duration * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.25);
  src.connect(gain);
  gain.connect(dest);
  src.start(now);
  src.stop(now + duration + 0.3);
}
