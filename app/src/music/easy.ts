// «Versión fácil» actual: simplificación de acordes y cejilla recomendada.
// Traslado fiel de simplifyChord, easyScore y bestEasyCapo (index.html). La versión mejorada
// («Hazme esta canción más fácil», con criterios armónicos explicados) es trabajo de la Fase 2.
import { chordQualityKey } from './chords';
import { parseChordSymbol, transposeChord } from './notes';

export const EASY_CHORDS: ReadonlySet<string> = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em', 'E7', 'A7', 'D7', 'G7', 'B7', 'C7']);

export function simplifyChord(ch: string): string {
  const { root, suffix } = parseChordSymbol(ch);
  const q = chordQualityKey(suffix);
  if (q === 'm' || q === 'm7' || q === 'm7b5' || q === 'dim') return root + 'm';
  if (q === '7' && EASY_CHORDS.has(root + '7')) return root + '7';
  return root;
}

export function easyScore(ch: string): number {
  const s = simplifyChord(ch);
  if (EASY_CHORDS.has(s)) return 1;
  if (s === 'F' || s === 'Bm') return 0.4;
  return 0;
}

/** Traste de cejilla (0-7) con el que la canción queda con más acordes fáciles. */
export function bestEasyCapo(content: string, transposeBy: number): number {
  const raw = [...String(content || '').matchAll(/\[([A-G][#b]?[^\]\s]*)\]/g)].map((m) => m[1]!);
  const uniq = Array.from(new Set(raw));
  if (!uniq.length) return 0;
  let best = 0;
  let bestScore = -1;
  for (let c = 0; c <= 7; c++) {
    const sc = uniq.reduce((acc, ch) => acc + easyScore(transposeChord(ch, transposeBy - c)), 0) / uniq.length - c * 0.03;
    if (sc > bestScore + 1e-9) {
      bestScore = sc;
      best = c;
    }
  }
  return best;
}
