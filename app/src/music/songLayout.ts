// Modelo de una canción lista para pintar: secciones, líneas de letra y acordes colocados.
// Es la parte pura de renderSongView (index.html), separada del HTML para poder probarla.
import { simplifyChord } from './easy';
import { keyUsesFlats, parseChordSymbol, respellChord, transposeChord } from './notes';
import { normalizeSongContent, transposeTabLine } from './songFormat';

/**
 * Acordes que la vista de canción reconoce entre corchetes. Es exactamente la expresión de la app actual,
 * con sus límites conocidos (no reconoce, p. ej., [Bm7b5], [C°] ni [F#m7(b5)]): ver docs/fase-1/informe.md.
 */
export const SONG_CHORD_RE = /\[([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|[°ø+]|\d{1,2}|[#b]\d{1,2}|\([^)\]]*\))*(?:\/[A-G][#b]?)?)\]/g;
const SINGLE_CHORD_LINE_RE = /^\[([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|[°ø+]|\d{1,2}|[#b]\d{1,2}|\([^)\]]*\))*(?:\/[A-G][#b]?)?)\]$/;

export interface LayoutOptions {
  /** Desplazamiento efectivo en semitonos: transposición − cejilla. */
  shift: number;
  /** Escribir los acordes en bemoles (según la tonalidad de destino). */
  flats: boolean;
  /** Versión fácil activada. */
  easy: boolean;
}

export interface ChordSegment {
  /** Acorde que va encima de este trozo de letra (notación americana, ya transpuesto) o null. */
  chord: string | null;
  lyric: string;
}

export type SongLine =
  | { kind: 'section'; index: number; name: string }
  | { kind: 'text'; index: number; text: string }
  | { kind: 'chords'; index: number; segments: ChordSegment[]; lyric: string; chords: string[] };

export interface SongLayout {
  lines: SongLine[];
  /** Acordes distintos en orden de aparición (para la tira de diagramas y el entrenador). */
  uniqueChords: string[];
  /** Todos los acordes en el orden en que suenan (sin repetir el mismo dos veces seguidas), para «Cómo tocarla». */
  chordSequence: string[];
}

/** Tonalidad mostrada en la cabecera y si los acordes deben escribirse con bemoles. */
export function targetKey(versionKey: string, shift: number): { key: string; flats: boolean } {
  const raw = transposeChord(versionKey || 'C', shift);
  const tk = parseChordSymbol(raw);
  const flats = keyUsesFlats(tk.root, /^m(?!aj)/.test(tk.suffix || ''));
  return { key: respellChord(raw, flats), flats };
}

export function layoutSong(content: string, opts: LayoutOptions): SongLayout {
  const lines = normalizeSongContent(content || '').split('\n');
  const uniqueChords: string[] = [];
  const seen = new Set<string>();
  const out: SongLine[] = lines.map((rawLine, index): SongLine => {
    const trimmed = rawLine.trim();
    if (/^\[[^\]]+\]$/.test(trimmed) && !SINGLE_CHORD_LINE_RE.test(trimmed)) {
      return { kind: 'section', index, name: trimmed.slice(1, -1) };
    }
    const matches = [...rawLine.matchAll(SONG_CHORD_RE)];
    if (!matches.length) {
      return { kind: 'text', index, text: opts.shift ? transposeTabLine(rawLine, opts.shift) : rawLine };
    }
    const segments: ChordSegment[] = [];
    const chords: string[] = [];
    const pushWords = (text: string, chord: string | null) => {
      const first = (text.match(/^\S*\s*/) ?? [''])[0]!;
      segments.push({ chord, lyric: first });
      (text.slice(first.length).match(/\S+\s*|\s+/g) ?? []).forEach((w) => segments.push({ chord: null, lyric: w }));
    };
    const lead = rawLine.slice(0, matches[0]!.index);
    if (lead) pushWords(lead, null);
    let lastPos = 0;
    let lyric = '';
    matches.forEach((m, k) => {
      lyric += rawLine.slice(lastPos, m.index);
      let chord = respellChord(transposeChord(m[1]!, opts.shift), opts.flats);
      if (opts.easy) chord = simplifyChord(chord);
      if (!seen.has(chord)) {
        seen.add(chord);
        uniqueChords.push(chord);
      }
      chords.push(chord);
      lastPos = m.index! + m[0].length;
      const next = matches[k + 1];
      pushWords(rawLine.slice(lastPos, next ? next.index : rawLine.length), chord);
    });
    lyric += rawLine.slice(lastPos);
    return { kind: 'chords', index, segments, lyric, chords };
  });
  const chordSequence: string[] = [];
  for (const l of out) if (l.kind === 'chords') for (const c of l.chords) if (c && c !== chordSequence[chordSequence.length - 1]) chordSequence.push(c);
  return { lines: out, uniqueChords, chordSequence };
}

/**
 * Fila de acordes en texto monoespaciado (la que usa la app actual en «Solo acordes» y en líneas sin letra):
 * cada acorde va en la columna donde empieza su trozo de letra, con al menos un espacio entre acordes.
 * Devuelve los trozos de relleno y acorde en orden, para pintar cada acorde como elemento propio.
 */
export function chordRowPieces(segments: readonly ChordSegment[], display: (chord: string) => string): { pad: string; chord: string; shown: string }[] {
  const out: { pad: string; chord: string; shown: string }[] = [];
  let col = 0;      // longitud de la letra antes del trozo actual
  let vis = 0;      // ancho visible de la fila de acordes
  for (const seg of segments) {
    if (seg.chord) {
      let pad = '';
      if (vis > 0 && vis >= col) { pad += ' '; vis += 1; }
      while (vis < col) { pad += ' '; vis += 1; }
      const shown = display(seg.chord);
      out.push({ pad, chord: seg.chord, shown });
      vis += shown.length;
    }
    col += seg.lyric.length;
  }
  return out;
}
