// «El tono para tu voz» (asistente de cejilla de la app actual): mide tu tesitura cantando y calcula en qué tono
// te queda mejor cada canción. Traslado fiel de midiName, bestKeyForVoice y el cálculo de startVoiceRangeCapture.
import type { LocalStore } from '../../data/localStore';
import { localDayKey } from '../../data/localStore';
import { formatChordDisplay, normalizeRoot, parseChordSymbol, sharpIndex, SHARP_NOTES, type NotationSystem } from '../../music/notes';

export interface VoiceRange { low: number; high: number; at: string }

export function readVoiceRange(scores: Record<string, unknown>): VoiceRange | null {
  const v = scores.voiceRange as VoiceRange | undefined;
  return v && typeof v.low === 'number' && typeof v.high === 'number' ? v : null;
}

/** midiName: nombre de una nota MIDI con su octava (C4, Do4…). */
export function midiName(m: number, notation: NotationSystem): string {
  return `${formatChordDisplay(SHARP_NOTES[((m % 12) + 12) % 12]!, notation)}${Math.floor(m / 12) - 1}`;
}

/** bestKeyForVoice: el desplazamiento (−6…+6 semitonos) cuya tesitura típica de melodía encaja mejor con tu voz. */
export function bestKeyForVoice(vr: VoiceRange, key: string): { t: number; score: number; key: string } {
  const { root, suffix } = parseChordSymbol(key || 'C');
  const tonicPc = sharpIndex(normalizeRoot(root)); // PC(root) de la actual
  let best: { t: number; score: number; key: string } | null = null;
  for (let t = -6; t <= 6; t++) {
    const pc = (tonicPc + t + 12) % 12;
    for (let oct = 2; oct <= 5; oct++) {
      const T = 12 * (oct + 1) + pc;
      const lo = T - 5, hi = T + 12; // tesitura típica de una melodía alrededor de la tónica
      const overlap = Math.max(0, Math.min(hi, vr.high) - Math.max(lo, vr.low));
      const outside = Math.max(0, vr.low - lo) + Math.max(0, hi - vr.high);
      const score = overlap - outside * 1.5 - Math.abs(t) * 0.15;
      if (!best || score > best.score) best = { t, score, key: SHARP_NOTES[pc] + (/^m(?!aj)/.test(suffix) ? 'm' : '') };
    }
  }
  return best!;
}

/** Frecuencia → nota MIDI si está en el rango de la voz que se acepta (70–1100 Hz). */
export function voiceMidi(f: number | null): number | null {
  return f && f > 70 && f < 1100 ? Math.round(69 + 12 * Math.log2(f / 440)) : null;
}

/** Cierre de la medición (8 s): necesita 25 notas y 5 semitonos entre los percentiles 8 y 92. */
export function finishVoiceRange(store: LocalStore, notes: number[], now = new Date()): { ok: true; range: VoiceRange } | { ok: false; msg: string } {
  if (notes.length < 25) return { ok: false, msg: 'No he oído suficiente voz. Acércate al micro e inténtalo otra vez.' };
  const sorted = [...notes].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.08)]!, high = sorted[Math.floor(sorted.length * 0.92)]!;
  if (high - low < 5) return { ok: false, msg: 'Desliza la voz de grave a agudo para medir toda tu tesitura.' };
  const range = { low, high, at: localDayKey(now) };
  store.writeScores({ ...store.readScores(), voiceRange: range });
  return { ok: true, range };
}

/** Para Componer: los tonos (mayores o menores) más cómodos para tu voz, prefiriendo los de acordes fáciles en
 *  guitarra (sin cejilla). Usa la misma tesitura típica de melodía que bestKeyForVoice. */
const EASY_MAJOR: Record<string, number> = { C: 1.5, G: 1.5, D: 1.5, A: 1.5, E: 1.5, F: 0.5 };
const EASY_MINOR: Record<string, number> = { A: 1.5, E: 1.5, D: 1.5, B: 0.3 };
export function voiceKeySuggestions(vr: VoiceRange, minor: boolean, n = 3): { pc: number; key: string; easy: boolean }[] {
  const out: { pc: number; key: string; easy: boolean; score: number }[] = [];
  for (let pc = 0; pc < 12; pc++) {
    let fit = -Infinity;
    for (let oct = 2; oct <= 5; oct++) {
      const T = 12 * (oct + 1) + pc, lo = T - 5, hi = T + 12;
      const overlap = Math.max(0, Math.min(hi, vr.high) - Math.max(lo, vr.low));
      const outside = Math.max(0, vr.low - lo) + Math.max(0, hi - vr.high);
      fit = Math.max(fit, overlap - outside * 1.5);
    }
    const bonus = (minor ? EASY_MINOR : EASY_MAJOR)[SHARP_NOTES[pc]!] ?? 0;
    out.push({ pc, key: SHARP_NOTES[pc]!, easy: bonus >= 1.5, score: fit + bonus });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, n).map(({ pc, key, easy }) => ({ pc, key, easy }));
}
