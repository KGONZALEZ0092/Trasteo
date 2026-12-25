// Motor común de los juegos de percusión (Eco rítmico y Dos manos): reloj de audio con lookahead, sonidos
// (bombo, caja/tapa y clic grabados, con síntesis de respaldo), evaluación por milisegundos, latencia calibrable,
// semillas para el reto diario y patrones.
import { drumKit } from '../../audio/sampler';
import { ensureAudio, playGameDrum } from '../../audio/synth';
import type { LocalStore } from '../../data/localStore';
import { recordGameScore } from './scores';
import { pathRecord } from '../learn/learn';
import { weeklyEvent } from '../progress/weekly';
import { RHYTHM_CATS, RHYTHM_LIBRARY, type Rhythm } from '../learn/rhythmData';

// ---------- Sonidos ----------
export type PercSound = 'low' | 'high' | 'click' | 'accent' | 'boom' | 'crack';
const SAMPLE: Record<PercSound, number> = { low: 0, high: 2, click: 5, accent: 4, boom: 27, crack: 28 }; // bombo, caja, charles, aro, bombo de concierto ff, caja ff
// Efecto potente (Dos manos): cada golpe se apila con otra grabación y pasa por un compresor con más volumen.
const LAYER: Partial<Record<PercSound, [number, number]>> = { boom: [0, 0.9], crack: [29, 0.55] };
let punch: { c: BaseAudioContext; node: AudioNode } | null = null;
function punchBus(c: AudioContext): AudioNode {
  if (punch?.c === c) return punch.node;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.12;
  const g = c.createGain(); g.gain.value = 1.8; comp.connect(g); g.connect(c.destination);
  punch = { c, node: comp }; return comp;
}
export function prefetchPerc(c?: AudioContext): void { drumKit.prefetch(); if (c) void drumKit.ready(c, 15000); }
/** Suena en el instante `when` del reloj de audio. */
export function playPerc(c: AudioContext, when: number, s: PercSound, vel = 1): void {
  if (drumKit.isReady(c)) {
    const strong = s === 'boom' || s === 'crack';
    const g = c.createGain(); g.connect(strong ? punchBus(c) : c.destination);
    const v = { low: 0.9, high: 0.7, click: 0.35, accent: 0.5, boom: 1, crack: 0.9 }[s] * vel;
    const dur = s === 'click' ? 0.08 : s === 'boom' ? 0.9 : s === 'crack' ? 0.45 : 0.3;
    const ok = drumKit.note(c, when, SAMPLE[s], v, dur, g, 0.08);
    const l = LAYER[s]; if (ok && l) drumKit.note(c, when, l[0], v * l[1], 0.3, g, 0.05);
    if (ok) return;
  }
  const kind = s === 'low' || s === 'boom' ? 'chuck' : s === 'high' || s === 'crack' ? 'snare' : 'hihat';
  playGameDrum(kind, Math.max(0, when - c.currentTime), s === 'click' ? 0.05 * vel : 0.12 * vel);
}

// ---------- Kits de Dos manos ----------
/** Instrumentos de percusión para los dos carriles (grabaciones CC0 del sprite de percusión). */
export type PercKit = 'bateria' | 'cajon' | 'congas' | 'bongos' | 'trueno';
export const PERC_KITS: { id: PercKit; name: string; low: number; high: number }[] = [
  { id: 'bateria', name: 'Batería', low: 0, high: 2 },
  { id: 'cajon', name: 'Cajón', low: 9, high: 11 },
  { id: 'congas', name: 'Congas', low: 18, high: 16 },
  { id: 'bongos', name: 'Bongós', low: 20, high: 19 },
  { id: 'trueno', name: 'Trueno (potente)', low: 27, high: 28 },
];
const KIT_KEY = 'trasteo_dm_kit';
export function savedKit(): PercKit {
  try {
    const v = localStorage.getItem(KIT_KEY);
    if (PERC_KITS.some((k) => k.id === v)) return v as PercKit;
    return localStorage.getItem('trasteo_dm_power') === '0' ? 'bateria' : 'trueno'; // antiguo botón «Potente»
  } catch { return 'trueno'; }
}
export function saveKit(k: PercKit): void { try { localStorage.setItem(KIT_KEY, k); } catch { /* sin almacenamiento */ } }
/** Golpe del carril A (grave, lane 0) o B (agudo, lane 1) con el kit elegido. */
export function playKit(c: AudioContext, when: number, kit: PercKit, lane: 0 | 1, vel = 1): void {
  if (kit === 'trueno') { playPerc(c, when, lane === 0 ? 'boom' : 'crack', vel); return; }
  if (kit === 'bateria') { playPerc(c, when, lane === 0 ? 'low' : 'high', vel); return; }
  const k = PERC_KITS.find((x) => x.id === kit)!;
  if (drumKit.isReady(c)) {
    const g = c.createGain(); let out: AudioNode = c.destination;
    if (kit === 'cajon') {
      // Grave: más cuerpo y sin brillo (centro del cajón). Agudo: sin graves y con el chasquido de la esquina.
      const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter();
      if (lane === 0) { f1.type = 'lowshelf'; f1.frequency.value = 140; f1.gain.value = 9; f2.type = 'lowpass'; f2.frequency.value = 900; g.gain.value = 1.3; }
      else { f1.type = 'highpass'; f1.frequency.value = 650; f2.type = 'peaking'; f2.frequency.value = 3200; f2.Q.value = 0.9; f2.gain.value = 8; g.gain.value = 1.1; }
      f1.connect(f2); f2.connect(out); out = f1;
    }
    g.connect(out);
    if (drumKit.note(c, when, lane === 0 ? k.low : k.high, (lane === 0 ? 1 : 0.85) * vel, 0.5, g, 0.06)) return;
  }
  playPerc(c, when, lane === 0 ? 'low' : 'high', vel);
}

// ---------- Reloj ----------
/** sound: sonido fijo; o bien lane + kit (Dos manos): golpe del carril con el instrumento elegido. */
export interface ScheduledEvent { t: number; sound?: PercSound; lane?: 0 | 1; kit?: PercKit; vel?: number }
/** Programa los sonidos con antelación sobre el reloj de audio: el temporizador solo despierta al planificador
 *  (patrón «lookahead»); el pulso lo marca siempre AudioContext.currentTime. */
export class AudioScheduler {
  private timer = 0; private i = 0;
  constructor(private c: AudioContext, private events: ScheduledEvent[], private ahead = 0.15) {}
  start(): void {
    this.events.sort((a, b) => a.t - b.t);
    const tick = () => {
      const until = this.c.currentTime + this.ahead;
      while (this.i < this.events.length && this.events[this.i]!.t <= until) {
        const e = this.events[this.i++]!;
        if (e.t >= this.c.currentTime - 0.01) { if (e.lane !== undefined) playKit(this.c, e.t, e.kit ?? 'bateria', e.lane, e.vel); else playPerc(this.c, e.t, e.sound ?? 'click', e.vel); }
      }
    };
    tick(); this.timer = window.setInterval(tick, 25);
  }
  stop(): void { clearInterval(this.timer); this.timer = 0; }
}

/** Instante de audio de un toque (evento de puntero o teclado), sin la latencia calibrada. */
export function tapTime(c: AudioContext, ev?: { timeStamp: number }): number {
  const lat = readLatency() / 1000;
  const ts = c.getOutputTimestamp?.();
  if (ev && ts && ts.contextTime != null && ts.performanceTime != null && ts.performanceTime > 0) {
    return ts.contextTime + (ev.timeStamp - ts.performanceTime) / 1000 - lat;
  }
  return c.currentTime - lat;
}

export function audio(): AudioContext | null {
  const c = ensureAudio(); if (!c) return null;
  if (c.state === 'suspended') void c.resume();
  prefetchPerc(c);
  return c;
}

// ---------- Latencia ----------
const LAT_KEY = 'trasteo_perc_latency_v1';
export function readLatency(): number { try { const v = Number(localStorage.getItem(LAT_KEY)); return Number.isFinite(v) ? Math.max(-150, Math.min(400, v)) : 0; } catch { return 0; } }
export function writeLatency(ms: number): void { try { localStorage.setItem(LAT_KEY, String(Math.round(ms))); } catch { /* sin espacio */ } }

// ---------- Evaluación ----------
export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'miss';
export const WINDOWS = { perfect: 45, good: 110, hit: 180 };
export function grade(deltaMs: number): Grade {
  const a = Math.abs(deltaMs);
  if (a <= WINDOWS.perfect) return 'perfect';
  if (a <= WINDOWS.good) return 'good';
  if (a <= WINDOWS.hit) return deltaMs < 0 ? 'early' : 'late';
  return 'miss';
}
export const GRADE_POINTS: Record<Grade, number> = { perfect: 100, good: 60, early: 25, late: 25, miss: 0 };
export const GRADE_LABEL: Record<Grade, string> = { perfect: '¡Perfecto!', good: 'Bien', early: 'Adelantado', late: 'Atrasado', miss: 'Fallo' };
export const GRADE_COLOR: Record<Grade, string> = { perfect: '#34d399', good: '#a3e635', early: '#38bdf8', late: '#f59e0b', miss: '#f43f5e' };

export interface Stats { score: number; streak: number; best: number; counts: Record<Grade, number>; deltas: number[]; extra: number }
export const newStats = (): Stats => ({ score: 0, streak: 0, best: 0, counts: { perfect: 0, good: 0, early: 0, late: 0, miss: 0 }, deltas: [], extra: 0 });
/** Suma un resultado: puntos con multiplicador por racha (hasta ×2). */
export function addResult(s: Stats, g: Grade, deltaMs?: number): void {
  s.counts[g]++;
  if (g === 'miss') { s.streak = 0; return; }
  if (deltaMs != null) s.deltas.push(deltaMs);
  s.streak = g === 'perfect' || g === 'good' ? s.streak + 1 : 0;
  s.best = Math.max(s.best, s.streak);
  s.score += Math.round(GRADE_POINTS[g] * (1 + Math.min(1, s.streak * 0.05)));
}
export const meanDev = (s: Stats): number => (s.deltas.length ? s.deltas.reduce((a, b) => a + b, 0) / s.deltas.length : 0);
export const accuracy = (s: Stats): number => { const n = Object.values(s.counts).reduce((a, b) => a + b, 0) + s.extra; return n ? (s.counts.perfect + s.counts.good * 0.75 + (s.counts.early + s.counts.late) * 0.35) / n : 0; };
/** Guarda el récord en los mismos puntos de juego que el resto (trasteo_scores_v1). */
export const saveRecord = (store: LocalStore, game: 'eco' | 'manos', s: Stats, level: string): boolean => recordGameScore(store, game, s.score, s.best, level);

// ---------- Azar con semilla (reto diario) ----------
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function seedFrom(text: string): number { let h = 2166136261; for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export const todaySeed = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- Eco rítmico: patrones (posiciones en tiempos de negra) ----------
export type EcoLevel = 'facil' | 'medio' | 'dificil';
export interface EcoPattern { name: string; bars: 1 | 2; hits: number[] }
const T = 1 / 3;
export const ECO_PRESETS: Record<EcoLevel, EcoPattern[]> = {
  facil: [
    { name: 'Cuatro negras', bars: 1, hits: [0, 1, 2, 3] },
    { name: 'Negra con silencio', bars: 1, hits: [0, 1, 3] },
    { name: 'Uno y tres', bars: 1, hits: [0, 2] },
    { name: 'Corcheas al final', bars: 1, hits: [0, 1, 2, 2.5, 3] },
    { name: 'Silencio en el uno', bars: 1, hits: [1, 2, 3] },
  ],
  medio: [
    { name: 'Corcheas', bars: 1, hits: [0, 0.5, 1, 1.5, 2, 3] },
    { name: 'Síncopa', bars: 1, hits: [0, 1, 1.5, 2.5, 3] },
    { name: 'Galope', bars: 1, hits: [0, 0.5, 1, 2, 2.5, 3] },
    { name: 'Contratiempos', bars: 1, hits: [0.5, 1.5, 2.5, 3.5] },
    { name: 'Tresillo', bars: 1, hits: [0, T, 2 * T, 1, 2, 3] },
    { name: 'Charlestón', bars: 1, hits: [0, 1.5, 2, 3] },
  ],
  dificil: [
    { name: 'Clave 3-2', bars: 2, hits: [0, 1.5, 3, 5, 6] },
    { name: 'Síncopa larga', bars: 2, hits: [0, 0.5, 1.5, 2.5, 3, 4, 5.5, 6, 7] },
    { name: 'Tresillos y corcheas', bars: 2, hits: [0, T, 2 * T, 1, 1.5, 2, 3, 4, 4.5, 5, 5 + T, 5 + 2 * T, 6] },
    { name: 'Tresillo cubano', bars: 1, hits: [0, 1.5, 3] },
    { name: 'Respuesta a contratiempo', bars: 2, hits: [0, 1, 2.5, 3.5, 4.5, 5, 6.5] },
  ],
};
/** Patrón al azar del nivel: con semilla (reto diario) siempre el mismo; mezcla presets con patrones generados. */
export function ecoPattern(level: EcoLevel, rand: () => number): EcoPattern {
  if (rand() < 0.55) { const list = ECO_PRESETS[level]; return list[Math.floor(rand() * list.length)]!; }
  const bars: 1 | 2 = level === 'dificil' && rand() < 0.6 ? 2 : 1;
  const grid = level === 'facil' ? [0, 1, 2, 3] : level === 'medio' ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, T, 2 * T, 2 + T, 2 + 2 * T];
  const p = level === 'facil' ? 0.7 : 0.5;
  const hits: number[] = [];
  for (let b = 0; b < bars; b++) for (const g of grid) if (rand() < p) hits.push(b * 4 + g);
  if (!hits.includes(0)) hits.push(0);
  const clean = [...new Set(hits.map((h) => Math.round(h * 1000) / 1000))].sort((a, b) => a - b).filter((h, i, a) => i === 0 || h - a[i - 1]! > 0.3);
  return { name: 'Patrón sorpresa', bars, hits: clean.length >= 3 ? clean : [0, 1, 2, 3] };
}

/** Une golpes esperados y toques: cada esperado toma el toque más cercano (≤180 ms) aún libre. */
export function matchTaps(expected: number[], taps: number[]): { exp: number; tap: number | null; deltaMs: number | null; grade: Grade }[] {
  const used = new Set<number>();
  return expected.map((e) => {
    let best = -1, bd = Infinity;
    taps.forEach((t, j) => { if (used.has(j)) return; const d = Math.abs(t - e); if (d < bd) { bd = d; best = j; } });
    if (best < 0 || bd * 1000 > WINDOWS.hit) return { exp: e, tap: null, deltaMs: null, grade: 'miss' as Grade };
    used.add(best);
    const d = (taps[best]! - e) * 1000;
    return { exp: e, tap: taps[best]!, deltaMs: d, grade: grade(d) };
  });
}

// ---------- Dos manos: patrones de dos carriles (A grave, B agudo), en tiempos dentro del ciclo ----------
export interface TwoLanePattern { id: string; name: string; desc: string; beats: number; a: number[]; b: number[]; accents?: number[]; group?: string; bpm?: number }
export const TWO_LANE_PRESETS: TwoLanePattern[] = [
  { id: 'contra', name: 'Pulso + contratiempo', desc: 'Izquierda en cada tiempo, derecha justo en medio (el «y»).', beats: 4, a: [0, 1, 2, 3], b: [0.5, 1.5, 2.5, 3.5] },
  { id: 'backbeat', name: 'Bombo y caja', desc: 'Bombo en 1 y 3, caja en 2 y 4: el ritmo del rock y el pop.', beats: 4, a: [0, 2], b: [1, 3] },
  { id: 'ternaria', name: 'Célula ternaria', desc: 'Pulso en negras y la derecha en la última corchea de cada tresillo (swing/shuffle).', beats: 4, a: [0, 1, 2, 3], b: [2 * T, 1 + 2 * T, 2 + 2 * T, 3 + 2 * T] },
  { id: 'clave', name: 'Clave 3-2 simplificada', desc: 'Dos compases: pulso de negras abajo y la clave de son arriba.', beats: 8, a: [0, 1, 2, 3, 4, 5, 6, 7], b: [0, 1.5, 3, 5, 6] },
  { id: 'tresillo', name: 'Tresillo + pulso', desc: 'El 3+3+2 de la rumba y el reguetón sobre el pulso.', beats: 4, a: [0, 1, 2, 3], b: [0, 1.5, 3] },
  { id: '3x2', name: 'Polirritmo 3:2', desc: 'Dos golpes iguales abajo y tres iguales arriba en el mismo tiempo (cuadrícula de 6).', beats: 2, a: [0, 1], b: [0, 2 * T, 4 * T] },
];

// Si todos los golpes caen en acentos (milonga…), el carril agudo toca el pulso que queda libre o, si no, el «y».
function fillB(a: number[], beats: number): number[] {
  const free = Array.from({ length: beats }, (_, k) => k).filter((k) => !a.includes(k));
  return free.length ? free : Array.from({ length: beats }, (_, k) => k + 0.5);
}
/** Cualquier ritmo de Aprende › Ritmos en dos carriles, como se tocaría con dos manos sobre un cajón:
 *  A (grave) = los golpes hacia abajo y de bajo (D, p, P, R, abanico); B (agudo) = los golpes (✕) y los de arriba.
 *  Si el ritmo solo tiene un tipo de golpe (sevillanas, rasgueos seguidos…), A marca los acentos y B el resto. */
export function rhythmToTwoLane(r: Rhythm): TwoLanePattern {
  const n = r.beats * r.sub;
  const at = (i: number) => Math.round((i / r.sub) * 1000) / 1000;
  const idx = (re: RegExp) => Array.from({ length: n }, (_, i) => i).filter((i) => re.test(r.strum[i] ?? '-'));
  let a = idx(/[DPpRAa]/), b = idx(/[UuX]/);
  let how = 'Grave: los golpes hacia abajo; agudo: los golpes (✕) y los de arriba';
  if (!a.length || !b.length) {
    const all = idx(/[DUXPpRAau]/);
    let acc = r.accents.filter((i) => all.includes(i));
    if (!acc.length) acc = all.filter((i) => i % (r.sub * r.beats) === 0).slice(0, 1);
    if (!acc.length) acc = all.slice(0, 1);
    a = acc; b = all.filter((i) => !acc.includes(i));
    how = 'Grave: los acentos del ritmo; agudo: el resto de golpes';
  }
  // Ritmos en semicorcheas: el carril agudo se queda en la rejilla de corcheas (si no, es imposible de tocar).
  if (r.sub >= 4 && b.length > 2 * r.beats) { const half = r.sub / 2; b = b.filter((i) => i % half === 0 || r.strum[i] === 'X'); }
  const A = a.map(at);
  const cat = RHYTHM_CATS.find((c) => c.id === r.cat)?.name ?? 'Ritmos';
  return { id: 'r-' + r.id, name: r.name, group: 'Ritmos · ' + cat, bpm: r.bpm, beats: r.beats, a: A, b: b.length ? b.map(at) : fillB(A, r.beats),
    desc: `${r.compas}. ${how} (${r.strum.replace(/-/g, '·')}).` };
}
export const TWO_LANE_ALL: TwoLanePattern[] = [...TWO_LANE_PRESETS.map((p) => ({ ...p, group: 'Patrones de percusión' })), ...RHYTHM_LIBRARY.map(rhythmToTwoLane)];

// ---------- Abrir un juego con un objetivo (Camino, reto semanal, rutina) ----------
export interface PercStart { game: 'eco' | 'dosmanos'; ref: string; goal?: string; bpm?: number }
let pendingStart: PercStart | null = null;
export const setPercStart = (p: PercStart | null): void => { pendingStart = p; };
export function takePercStart(game: PercStart['game']): PercStart | null { const p = pendingStart; if (p?.game !== game) return null; pendingStart = null; return p; }
/** Patrón de Dos manos para un ritmo (id de Aprende o patrón del antiguo Salto). */
export function twoLaneFor(ref: string): TwoLanePattern | undefined {
  const r = RHYTHM_LIBRARY.find((x) => x.salto === ref) ?? RHYTHM_LIBRARY.find((x) => x.id === ref);
  return TWO_LANE_ALL.find((p) => p.id === ref) ?? (r ? TWO_LANE_ALL.find((p) => p.id === 'r-' + r.id) : undefined);
}
/** Ref con la que una partida de Dos manos cuenta para el Camino y el reto semanal. */
export const twoLaneKey = (pid: string): string => pid.replace(/^r-/, '');

/** Partida terminada con al menos un 70 %: marca los pasos del Camino y la tarea del reto semanal que toquen.
 *  Devuelve los avisos que hay que mostrar. */
export function percProgress(store: LocalStore, s: Stats, pathKeys: string[], weeklyKeys: string[]): string[] {
  if (accuracy(s) < 0.7 || Object.values(s.counts).reduce((a, b) => a + b, 0) < 6) return [];
  const out: string[] = [];
  for (const k of pathKeys) { const m = pathRecord(store, k); if (m) out.push(m); }
  for (const k of weeklyKeys) { const m = weeklyEvent(store, k); if (m) out.push(m); }
  return out;
}
