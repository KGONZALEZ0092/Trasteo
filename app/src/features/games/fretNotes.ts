// «Notas del mástil»: lógica del juego para aprender dónde está cada nota.
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
/** Afinación estándar de la 6ª a la 1ª (MIDI). */
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64];

export type FretMode = 'name' | 'find' | 'octaves' | 'ear' | 'tempo' | 'interval';
/** Modos: id, nombre, explicación e icono. */
export const FRET_MODES: [FretMode, string, string, string][] = [
  ['name', '¿Qué nota es?', 'Se ilumina una posición y dices qué nota es.', 'fa-circle-question'],
  ['find', 'Encuéntrala', 'Te decimos una nota y una cuerda: búscala.', 'fa-location-crosshairs'],
  ['octaves', 'Octavas', 'Encuentra la misma nota en tres sitios del mástil.', 'fa-layer-group'],
  ['ear', 'De oído', 'Suena una nota sin nombre: encuéntrala en el mástil.', 'fa-ear-listen'],
  ['tempo', 'A tempo', 'Con metrónomo: cada nota antes del siguiente pulso. Si aciertas, acelera.', 'fa-stopwatch-20'],
  ['interval', 'Intervalos', 'Desde la raíz marcada, encuentra el intervalo pedido.', 'fa-arrows-up-down'],
];
export const FRET_MODE_IDS = FRET_MODES.map(([m]) => m);
export type FretRange = 'open' | 'low' | 'mid' | 'all';
export interface FretSettings { mode: FretMode; range: FretRange; strings: number[]; naturals: boolean; /** Responder tocando la guitarra (micrófono). */ mic?: boolean }
export interface Pos { string: number; fret: number }

export const RANGE_FRETS: Record<FretRange, [number, number]> = { open: [0, 0], low: [0, 5], mid: [5, 12], all: [0, 12] };

/** Ajustes fijos para abrir el juego desde otro sitio (p. ej. el modo niños). */
let preset: FretSettings | null = null;
export const setFretNotesPreset = (s: FretSettings | null): void => { preset = s; };
export function takeFretNotesPreset(): FretSettings | null { const p = preset; preset = null; return p; }

export const noteAt = (p: Pos): number => (OPEN_MIDI[p.string]! + p.fret) % 12;
export const isNatural = (n: number): boolean => !NOTE_NAMES[n]!.includes('#');

/** Todas las posiciones válidas con los ajustes actuales. */
export function candidates(s: FretSettings): Pos[] {
  const [lo, hi] = RANGE_FRETS[s.range];
  const out: Pos[] = [];
  for (const st of s.strings) for (let f = lo; f <= hi; f++) { const p = { string: st, fret: f }; if (!s.naturals || isNatural(noteAt(p))) out.push(p); }
  return out;
}

/** Siguiente pregunta: evita repetir la anterior y da más peso a las notas falladas. */
export function nextQuestion(s: FretSettings, prev: Pos | null, misses: Record<number, number>, rand: () => number = Math.random): Pos {
  const all = candidates(s).filter((p) => !prev || p.string !== prev.string || p.fret !== prev.fret);
  const pool = all.length ? all : candidates(s);
  const w = pool.map((p) => 1 + Math.min(4, misses[noteAt(p)] ?? 0));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]!; if (r <= 0) return pool[i]!; }
  return pool[pool.length - 1]!;
}

/** Puntos de un acierto: base + racha + rapidez (respuesta en menos de 3 s). */
export function pointsFor(streak: number, ms: number): number {
  return 10 + Math.min(streak, 10) * 2 + Math.max(0, Math.round((3000 - ms) / 300));
}

export const midiAt = (p: Pos): number => OPEN_MIDI[p.string]! + p.fret;

/** Posiciones (en el rango y las cuerdas elegidas) donde está esa nota, sostenida o no. */
export function positionsOf(note: number, s: FretSettings, strings: number[] = s.strings): Pos[] {
  return candidates({ ...s, naturals: false, strings }).filter((p) => noteAt(p) === note);
}

/** Octavas: cuántos sitios distintos hay que encontrar (3, o menos si el rango no da para tantos). Con micrófono
 *  cuentan las alturas distintas (la misma altura en dos cuerdas suena igual). */
export function octaveGoal(note: number, s: FretSettings, mic = false): number {
  const ps = positionsOf(note, s);
  return Math.min(3, mic ? new Set(ps.map(midiAt)).size : ps.length);
}

/** Intervalos (semitonos y nombre). Con «solo naturales» se usan los más básicos. */
export const INTERVALS: [number, string][] = [
  [1, '2ª menor'], [2, '2ª mayor'], [3, '3ª menor'], [4, '3ª mayor'], [5, '4ª justa'], [6, 'Tritono'], [7, '5ª justa'],
  [8, '6ª menor'], [9, '6ª mayor'], [10, '7ª menor'], [11, '7ª mayor'], [12, 'Octava'],
];
export const BASIC_INTERVALS = [3, 4, 5, 7, 12];
export function pickInterval(naturals: boolean, rand: () => number = Math.random): number {
  const l = naturals ? BASIC_INTERVALS : INTERVALS.map(([n]) => n);
  return l[Math.floor(rand() * l.length)]!;
}
export const intervalName = (semis: number): string => INTERVALS.find(([n]) => n === semis)?.[1] ?? String(semis);

/** Micrófono: ¿la nota oída vale? Se acepta un error de una octava (los detectores fallan a veces por una). */
export const micMatches = (midi: number, wanted: number[]): boolean => wanted.some((w) => w === midi || Math.abs(w - midi) === 12);
/** Todas las alturas de una nota en el mástil de la guitarra (para los modos donde vale cualquier octava). */
export const allMidisOf = (note: number): number[] => Array.from({ length: 50 }, (_, i) => 40 + i).filter((m) => m % 12 === note);

/** A tempo: tiempos por nota, tempo inicial y subida tras cada cuatro aciertos seguidos. */
export const TEMPO_BEATS = 2, TEMPO_START = 60, TEMPO_STEP = 5, TEMPO_MAX = 160;
export const tempoAfter = (bpm: number, streak: number): number => (streak > 0 && streak % 4 === 0 ? Math.min(TEMPO_MAX, bpm + TEMPO_STEP) : bpm);

/** Estadísticas acumuladas (mapa de calor): aciertos y fallos por posición y por nota. */
export interface FretStats { pos: Record<string, [number, number]>; note: Record<string, [number, number]> }
export const STATS_KEY = 'trasteo_fretnotes_stats_v1';
export const emptyStats = (): FretStats => ({ pos: {}, note: {} });
export const posKey = (p: Pos): string => `${p.string}-${p.fret}`;
export function addStat(st: FretStats, pos: Pos | null, note: number, ok: boolean): FretStats {
  const bump = (r: Record<string, [number, number]>, k: string) => { const v = r[k] ?? [0, 0]; r[k] = ok ? [v[0] + 1, v[1]] : [v[0], v[1] + 1]; };
  const out: FretStats = { pos: { ...st.pos }, note: { ...st.note } };
  if (pos) bump(out.pos, posKey(pos));
  bump(out.note, String(note));
  return out;
}
/** Porcentaje de fallo de una posición (null si aún no hay datos). */
export function missRate(st: FretStats, p: Pos): number | null {
  const v = st.pos[posKey(p)];
  return v && v[0] + v[1] > 0 ? v[1] / (v[0] + v[1]) : null;
}
/** Notas que más fallas (con al menos 3 intentos), de peor a mejor. */
export function weakNotes(st: FretStats, n = 4): number[] {
  return Object.entries(st.note).filter(([, v]) => v[0] + v[1] >= 3 && v[1] > 0)
    .sort((a, b) => b[1][1] / (b[1][0] + b[1][1]) - a[1][1] / (a[1][0] + a[1][1])).slice(0, n).map(([k]) => Number(k));
}
export function loadStats(): FretStats {
  try { const v = JSON.parse(localStorage.getItem(STATS_KEY) || 'null'); if (v && v.pos && v.note) return v; } catch { /* nada */ }
  return emptyStats();
}
export function saveStats(st: FretStats): void { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch { /* sin espacio */ } }
