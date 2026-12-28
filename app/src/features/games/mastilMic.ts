// Micrófono del Mástil: traslado de toggleGuitarHeroMic de Trasteo clásico, con el detector de acordes.
//  · Ataques: el búfer de 2048 muestras se parte en 4 bloques; un rasgueo es un bloque posterior mucho más fuerte que
//    el inicio del búfer y que el fotograma anterior (no cuentan la cola del acorde anterior ni pequeñas oscilaciones).
//  · Acordes: tras cada rasgueo se analizan los fotogramas siguientes con el detector (ChordDetector: cromagrama
//    75-1300 Hz, plantillas y acorde rival), sin los primeros 50 ms; se decide cuando el mismo acorde gana 3
//    fotogramas seguidos (≥ 60 ms). Un acorde que no está en el juego es un fallo; si en 400 ms no hay un acorde
//    claro, el rasgueo no cuenta. Un golpe apagado esperado vale con cualquier golpe.
//  · Notas: 130 ms después del ataque, detector de tono McLeod (60-1300 Hz).
import { MIC_MIN_RMS, levelFromSamples } from '../../audio/micInput';
import { DEFAULT_OPTIONS, chordTemplate, cosineSimilarity, l2Normalize, parseChord, spectrumToChroma, TEMPLATE_WEIGHTS } from '../../audio/ChordDetector';
import { getChordNotes } from '../../music/chords';
import { SHARP_NOTES, normalizeRoot, parseChordSymbol } from '../../music/notes';
import { detectPitchMPM } from '../tuner/pitch';
import type { MastilGame } from './mastil';

export const MIC_DECIDE_MAX = 0.4;
const TRIADS = SHARP_NOTES.flatMap((r) => [r, r + 'm']);

const tplCache = new Map<string, Float32Array>();
export function chordTpl(label: string): Float32Array {
  const hit = tplCache.get(label);
  if (hit) return hit;
  let tpl: Float32Array;
  if (parseChord(label)) tpl = chordTemplate(label);
  else {
    // Acordes que el detector no modela (sus4, dim…): sus notas, tónica algo más fuerte
    tpl = new Float32Array(12).fill(TEMPLATE_WEIGHTS.outside);
    getChordNotes(label).forEach((n, i) => { const pc = SHARP_NOTES.indexOf(normalizeRoot(n) as (typeof SHARP_NOTES)[number]); if (pc >= 0) tpl[pc] = i === 0 ? 1 : 0.75; });
    l2Normalize(tpl);
  }
  tplCache.set(label, tpl);
  return tpl;
}
/** Familia del acorde (tónica + tercera): G y G7 son la misma familia y no compiten entre sí. */
export function chordFamily(label: string): string {
  const p = parseChord(label);
  return p ? `${p.root}${/^m(?!aj)/.test(p.quality) ? 'm' : ''}` : label;
}
/** Lo que suena en un fotograma: el carril del acorde del juego que gana con claridad, -1 si es claramente otro
 *  acorde, null si no está claro. */
export function chordDecision(chroma: Float32Array, pool: { label: string; isChord: boolean }[]): { lane: number; label: string; fam: string; s: number } | null {
  const o = DEFAULT_OPTIONS;
  const scored: { lane: number; label: string; fam: string; s: number }[] = [];
  pool.forEach((it, i) => { if (it && it.isChord !== false) scored.push({ lane: i, label: it.label, fam: chordFamily(it.label), s: cosineSimilarity(chroma, chordTpl(it.label)) }); });
  TRIADS.forEach((label) => { const fam = chordFamily(label); if (!scored.some((x) => x.fam === fam)) scored.push({ lane: -1, label, fam, s: cosineSimilarity(chroma, chordTpl(label)) }); });
  scored.sort((a, b) => b.s - a.s);
  const top = scored[0];
  if (!top || top.s < o.goodThreshold) return null;
  const rival = scored.find((x) => x.fam !== top.fam);
  if (rival && top.s < rival.s + o.rivalMargin) return null;
  return top;
}

/**
 * Verificación de hipótesis: en vez de «¿qué acorde suena?», «¿se parece a alguno de los que tocaban ahora?».
 * Acierto si la similitud con el acorde esperado pasa goodThreshold y ningún acorde de otra familia (que no sea
 * también esperado) le saca más de VERIFY_SLACK. Así C y Am solo compiten si los dos tocaban a la vez.
 */
export const VERIFY_SLACK = 0.03;
export function verifyExpected(chroma: Float32Array, expected: { lane: number; label: string }[], pool: { label: string; isChord: boolean }[]): { lane: number; label: string; s: number } | null {
  if (!expected.length) return null;
  const o = DEFAULT_OPTIONS;
  const fams = new Set(expected.map((e) => chordFamily(e.label)));
  let best: { lane: number; label: string; s: number } | null = null;
  for (const e of expected) { const s = cosineSimilarity(chroma, chordTpl(e.label)); if (!best || s > best.s) best = { lane: e.lane, label: e.label, s }; }
  if (!best || best.s < o.goodThreshold) return null;
  let rival = 0;
  const others = [...pool.filter((it) => it && it.isChord !== false).map((it) => it.label), ...TRIADS];
  for (const label of others) { if (fams.has(chordFamily(label))) continue; const s = cosineSimilarity(chroma, chordTpl(label)); if (s > rival) rival = s; }
  return best.s + VERIFY_SLACK >= rival ? best : null;
}

export interface MicCallbacks {
  /** Golpe del micrófono en el carril (−1: otro acorde u otra nota) en el instante t del juego. */
  hit(lane: number, t: number): void;
  /** Acorde fallado: lo que se ha oído y lo que tocaba (ya formateados). */
  wrong?(heard: string, expected: string): void;
  pitch(text: string): void;
  level(level: number): void;
  /** Cualquier ataque (también con el juego parado), para calibrar: instante (performance.now en s) y nivel 0-100. */
  onset?(wallS: number, level: number): void;
}

export class MastilMic {
  private onset: AnalyserNode; private chroma: AnalyserNode; private det: AnalyserNode;
  private onsetBuf: Float32Array<ArrayBuffer>; private detBuf: Float32Array<ArrayBuffer>; private timeBuf: Float32Array<ArrayBuffer>;
  private detChroma = new Float32Array(12);
  private prevRms = 0; private baseRms = 0.004; private lastOnset = 0; private lvl = 0;
  private pending: { tOnset: number; at: number; cand: string | null; n: number; since: number } | null = null;
  private timers: number[] = [];
  private raf = 0; private alive = true;

  constructor(private ctx: AudioContext, private stream: MediaStream, source: AudioNode, private game: MastilGame,
    private latency: () => number, private cb: MicCallbacks, private format: (c: string) => string) {
    this.onset = ctx.createAnalyser(); this.onset.fftSize = 2048; this.onset.smoothingTimeConstant = 0;
    this.chroma = ctx.createAnalyser(); this.chroma.fftSize = 8192; this.chroma.smoothingTimeConstant = 0;
    this.det = ctx.createAnalyser(); this.det.fftSize = DEFAULT_OPTIONS.fftSize; this.det.smoothingTimeConstant = 0.2;
    source.connect(this.onset); source.connect(this.chroma); source.connect(this.det);
    this.onsetBuf = new Float32Array(this.onset.fftSize);
    this.detBuf = new Float32Array(this.det.frequencyBinCount);
    this.timeBuf = new Float32Array(4096);
    this.source = source;
    this.loop();
  }
  private source: AudioNode;

  /** Margen antes de dar una nota por fallada: la decisión del micrófono llega después del rasgueo. */
  grace(): number { return (this.game.itemMode !== 'notes' ? MIC_DECIDE_MAX : 0.13) + this.latency() + 0.03; }

  stop(): void {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.timers.forEach((id) => clearTimeout(id));
    try { this.source.disconnect(); } catch { /* ya desconectado */ }
    this.stream.getTracks().forEach((tr) => tr.stop());
    this.pending = null;
  }

  private loop = (): void => {
    if (!this.alive) return;
    const buf = this.onsetBuf;
    this.onset.getFloatTimeDomainData(buf);
    const N = buf.length, blk = N >> 2;
    const blockRms = (from: number) => { let s2 = 0; for (let i = from; i < from + blk; i++) s2 += buf[i]! * buf[i]!; return Math.sqrt(s2 / blk); };
    const pre = blockRms(0);
    let post = 0, sAll = 0;
    for (let from = blk; from + blk <= N; from += blk) post = Math.max(post, blockRms(from));
    for (let i = 0; i < N; i++) sAll += buf[i]! * buf[i]!;
    const rms = Math.sqrt(sAll / N);
    this.lvl = this.lvl * 0.7 + rms * 0.3;
    const lvNow = Math.round(levelFromSamples(buf).level * 100);
    this.cb.level(lvNow); // misma escala que el medidor del afinador
    const nowS = performance.now() / 1000;
    // Nivel de fondo: baja rápido y sube despacio
    this.baseRms = rms < this.baseRms ? this.baseRms * 0.8 + rms * 0.2 : this.baseRms * 0.995 + rms * 0.005;
    const isOnset = post > Math.max(MIC_MIN_RMS, this.baseRms * 1.6) && post > pre * 1.4 && post > this.prevRms * 1.2 && nowS - this.lastOnset > 0.11;
    this.prevRms = rms;
    if (isOnset) this.cb.onset?.(nowS, lvNow);
    if (isOnset && this.game.running) {
      this.lastOnset = nowS;
      const tOnset = this.game.now() - this.latency();
      if (this.game.itemMode !== 'notes') this.chordStart(tOnset, nowS);
      else this.timers.push(window.setTimeout(() => { if (this.alive) this.noteResolve(tOnset); }, 130));
    } else if (isOnset) this.lastOnset = nowS;
    if (this.pending) this.chordStep(nowS);
    this.raf = requestAnimationFrame(this.loop);
  };

  private chordStart(tOnset: number, nowS: number): void {
    const win = this.game.windows();
    const expectedMute = this.game.notes.find((n) => !n.result && n.strumDir === 'mute' && Math.abs(n.t - tOnset) <= win.good);
    if (expectedMute) {
      this.pending = null;
      this.cb.pitch('Mic: ✕ apagado');
      this.cb.hit(expectedMute.lane, tOnset);
      return;
    }
    this.pending = { tOnset, at: nowS, cand: null, n: 0, since: 0 }; // un rasgueo nuevo sustituye al que no se decidió
  }

  private chordStep(nowS: number): void {
    const p = this.pending!;
    const o = DEFAULT_OPTIONS;
    const age = nowS - p.at;
    if (age < o.attackMaskMs / 1000) return;
    if (age > MIC_DECIDE_MAX) { this.pending = null; return; } // dudoso: no cuenta
    this.det.getFloatFrequencyData(this.detBuf);
    const chroma = spectrumToChroma(this.detBuf, this.ctx.sampleRate, this.det.fftSize, this.detChroma, o);
    // 1) ¿Se parece al acorde (o acordes) que tocaban en ese momento?
    const win = this.game.windows();
    const expected = this.game.notes.filter((n) => !n.result && n.isChord && n.strumDir !== 'mute' && (n === this.game.hold || Math.abs(n.t - p.tOnset) <= win.good))
      .map((n) => ({ lane: n.lane, label: this.game.pool[n.lane]?.label ?? n.label }));
    const v = verifyExpected(chroma, expected, this.game.pool);
    // 2) Si no, qué acorde suena (para contar el fallo y decir qué se ha oído).
    const d = v ? null : chordDecision(chroma, this.game.pool);
    const key = v ? `ok:${v.lane}` : d ? d.fam : null;
    if (!key) { p.cand = null; p.n = 0; return; }
    if (p.cand !== key) { p.cand = key; p.n = 0; p.since = nowS; }
    p.n++;
    if (p.n >= o.hitFrames && (nowS - p.since) * 1000 >= o.minConfirmMs - 1) {
      this.pending = null;
      if (v) { this.cb.pitch(`Mic: ${this.format(v.label)}`); this.cb.hit(v.lane, p.tOnset); return; }
      this.cb.pitch(`Mic: ${this.format(d!.label)}`);
      if (expected.length && !expected.some((e) => e.lane === d!.lane)) this.cb.wrong?.(this.format(d!.label), this.format(expected[0]!.label));
      this.cb.hit(d!.lane, p.tOnset);
    }
  }

  private noteResolve(tOnset: number): void {
    this.chroma.getFloatTimeDomainData(this.timeBuf);
    const det = detectPitchMPM(this.timeBuf, this.ctx.sampleRate, 60, 1300);
    // Sin tono claro, o demasiado flojo frente al fondo (la batería o el acompañamiento del propio juego que
    // entra por el micro): se ignora y no penaliza.
    if (!det || det.clarity < 0.88 || det.rms < Math.max(MIC_MIN_RMS * 1.6, this.baseRms * 2.2)) return;
    const midi = Math.round(69 + 12 * Math.log2(det.freq / 440));
    const note = SHARP_NOTES[((midi % 12) + 12) % 12]!;
    this.cb.pitch(`Mic: ${this.format(note)}`);
    const idx = this.game.pool.findIndex((p) => normalizeRoot(parseChordSymbol(p.label).root) === note);
    const win = this.game.windows();
    const expected = this.game.notes.filter((n) => !n.result && !n.isChord && Math.abs(n.t - tOnset) <= win.good);
    // Una nota que no toca ahora solo cuenta como fallo si se oye con mucha claridad (si no, puede ser el acompañamiento).
    if (idx === -1 || (expected.length && !expected.some((e) => e.lane === idx))) {
      if (det.clarity < 0.94) return;
    }
    this.cb.hit(idx !== -1 ? idx : -1, tOnset);
  }
}
