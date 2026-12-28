// Datos de las páginas de acordes para buscadores (acordes/<acorde>/): se compila con Vite en modo SSR al montar la
// web, para usar el mismo código de la app (lista del diccionario, notas, formas y diagramas).
import { EXPLORER_QUALITIES, explorerChordList } from '../../../app/src/music/arpeggios';
import { getChordNotes } from '../../../app/src/music/chords';
import { getChordVoicings } from '../../../app/src/music/voicings';
import { chordDiagramSvg } from '../../../app/src/music/diagram';
import { chordNameEs, chordSlug, QUALITY_ES } from '../../../app/src/music/chordSlug';
export { chordNameEs, chordSlug, QUALITY_ES };

const AMBER: Record<number, string> = { 50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f' };
const accent = (s: number) => AMBER[s] || '#f59e0b';

export interface ChordPage { chord: string; slug: string; quality: string; notes: string[]; diagrams: string[]; shapes: string[] }
export function chordPages(): ChordPage[] {
  const out: ChordPage[] = [];
  const seen = new Set<string>();
  for (const [q] of EXPLORER_QUALITIES) {
    if (q === 'Mm') continue;
    for (const chord of explorerChordList(q)) {
      const slug = chordSlug(chord);
      if (seen.has(slug)) continue;
      seen.add(slug);
      const voicings = getChordVoicings(chord).slice(0, 3);
      const diagrams = voicings.length
        ? voicings.map((v) => chordDiagramSvg(chord, 'guitar', { accent, shapeOverride: v.shape }))
        : [chordDiagramSvg(chord, 'guitar', { accent })];
      out.push({ chord, slug, quality: q, notes: getChordNotes(chord), diagrams, shapes: voicings.map((v) => v.shape.map((f) => (f < 0 ? 'x' : String(f))).join(v.shape.some((f) => f > 9) ? '-' : '')) });
    }
  }
  return out;
}
