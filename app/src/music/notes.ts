// Notas, raíces de acordes, transposición y notación (americana (english) / latina).
// Traslado fiel de index.html (commit 2143231): normalizeRoot, parseChordSymbol, transposeChord,
// keyUsesFlats, spellPc, respellChord, formatChordDisplay, noteToFreq.

export type NotationSystem = 'english' | 'latin';

export const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const FLAT_TO_SHARP: Record<string, string> = { Db: 'C#', Eb: 'D#', Fb: 'E', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B' };
const NOTE_TO_LATIN: Record<string, string> = {
  C: 'Do', 'C#': 'Do#', D: 'Re', 'D#': 'Re#', E: 'Mi', F: 'Fa', 'F#': 'Fa#', G: 'Sol', 'G#': 'Sol#', A: 'La', 'A#': 'La#', B: 'Si',
};
const FLAT_TO_LATIN: Record<string, string> = { Db: 'Reb', Eb: 'Mib', Gb: 'Solb', Ab: 'Lab', Bb: 'Sib' };

export interface ChordSymbol {
  /** Raíz normalizada en sostenidos (C, C#, D…). */
  root: string;
  /** Todo lo que sigue a la raíz, incluido un posible bajo «/X». */
  suffix: string;
}

/** Pc (0-11) de una nota en sostenidos, o -1 si no es una nota conocida. */
export function sharpIndex(note: string): number {
  return (SHARP_NOTES as readonly string[]).indexOf(note);
}

export function normalizeRoot(note: string | null | undefined): string {
  if (!note) return 'C';
  const clean = note.charAt(0).toUpperCase() + note.slice(1);
  return FLAT_TO_SHARP[clean] ?? clean;
}

export function parseChordSymbol(raw: unknown): ChordSymbol {
  const match = String(raw ?? '').trim().match(/^([A-Ga-g][#b]?)(.*)$/);
  if (!match) return { root: 'C', suffix: '' };
  return { root: normalizeRoot(match[1]), suffix: match[2] ?? '' };
}

/** Transpone un acorde (y su bajo) en semitonos. El resultado se escribe en sostenidos. */
export function transposeChord(chord: string, semitones: number): string {
  if (!chord) return chord;
  return chord
    .split('/')
    .map((part) => {
      const { root, suffix } = parseChordSymbol(part);
      const idx = sharpIndex(root);
      if (idx === -1) return part;
      return SHARP_NOTES[(idx + semitones + 120) % 12] + suffix;
    })
    .join('/');
}

/** ¿La tonalidad se escribe con bemoles? (Fa, Sib, Mib… en mayor; Rem, Solm, Dom… en menor). */
export function keyUsesFlats(root: string, minor: boolean): boolean {
  const r = normalizeRoot(root);
  return minor ? ['D', 'G', 'C', 'F', 'A#', 'D#'].includes(r) : ['F', 'A#', 'D#', 'G#', 'C#'].includes(r);
}

export function spellPc(pc: number, flats: boolean): string {
  return (flats ? FLAT_NOTES : SHARP_NOTES)[((pc % 12) + 12) % 12]!;
}

/** Reescribe un acorde en bemoles si la tonalidad lo pide (A# → Bb). */
export function respellChord(ch: string, flats: boolean): string {
  if (!flats) return ch;
  return String(ch)
    .split('/')
    .map((part) => {
      const { root, suffix } = parseChordSymbol(part);
      const i = sharpIndex(root);
      return (i >= 0 ? FLAT_NOTES[i] : root) + suffix;
    })
    .join('/');
}

/** Muestra un acorde en la notación elegida por el usuario. Internamente siempre es americana. */
export function formatChordDisplay(chord: string, notation: NotationSystem): string {
  if (!chord) return '';
  if (notation !== 'latin') return chord;
  return chord
    .split('/')
    .map((part) => {
      const raw = String(part).trim().match(/^([A-G]b)(.*)$/);
      if (raw && FLAT_TO_LATIN[raw[1]!]) return FLAT_TO_LATIN[raw[1]!] + (raw[2] ?? '');
      const { root, suffix } = parseChordSymbol(part);
      return (NOTE_TO_LATIN[root] ?? root) + suffix;
    })
    .join('/');
}

export function noteToFreq(note: string, octave = 4): number {
  const idx = sharpIndex(normalizeRoot(note));
  return 440 * Math.pow(2, ((octave + 1) * 12 + Math.max(0, idx) - 69) / 12);
}
