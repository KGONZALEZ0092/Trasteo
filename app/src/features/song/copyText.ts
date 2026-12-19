// Texto de «Copiar» (copyFormattedSong de la app actual): título — artista, línea en blanco y la canción en
// formato [Acorde] con la transposición elegida (sin cejilla ni versión fácil, como en la actual).
import { formatChordDisplay, normalizeSongContent, transposeChord, type NotationSystem } from '../../music';

const BRACKET_CHORD = /\[([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\/[A-G][#b]?)?)\]/g;

export function songCopyText(title: string, artist: string, content: string, transpose: number, notation: NotationSystem): string {
  const body = normalizeSongContent(content || '').replace(BRACKET_CHORD, (_m, ch: string) => `[${formatChordDisplay(transposeChord(ch, transpose), notation)}]`);
  return `${title} — ${artist || ''}\n\n${body}`;
}
