// «Notas del mástil»: lógica del juego para aprender dónde está cada nota.
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
/** Afinación estándar de la 6ª a la 1ª (MIDI). */
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64];

export type FretMode = 'name' | 'find';
export type FretRange = 'open' | 'low' | 'mid' | 'all';
export interface FretSettings { mode: FretMode; range: FretRange; strings: number[]; naturals: boolean }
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
