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

// ---- Ritmos, escalas y ukelele ----
import { RHYTHM_CATS, RHYTHM_LIBRARY, RHYTHM_VARIATIONS } from '../../../app/src/features/learn/rhythmData';
import { rhythmGridHtml } from '../../../app/src/features/learn/rhythms';
import { SCALE_TYPES, scaleDiagramSvg, scaleNotes, type ScaleType } from '../../../app/src/music/scales';
import { SHARP_NOTES } from '../../../app/src/music/notes';

export interface RhythmPage { id: string; name: string; cat: string; compas: string; bpm: number; desc: string; tip: string; grid: string; progs: [string, string[]][]; variations: string[]; legend: string[] }
export function rhythmPages(): RhythmPage[] {
  return RHYTHM_LIBRARY.map((r) => ({
    id: r.id, name: r.name, cat: RHYTHM_CATS.find((c) => c.id === r.cat)?.name ?? '', compas: r.compas, bpm: r.bpm, desc: r.desc, tip: r.tip,
    grid: rhythmGridHtml(r), progs: r.progs ?? [], variations: (RHYTHM_VARIATIONS[r.id] ?? []).map(([n]) => n),
    legend: [...new Set(r.strum.split(''))].filter((c) => c !== '-'),
  }));
}

export const SCALE_NAME_ES: Record<ScaleType, string> = { pent_minor: 'pentatónica menor', pent_major: 'pentatónica mayor', major: 'mayor', minor: 'menor natural', blues: 'de blues' };
export { SCALE_SLUG } from '../../../app/src/music/chordSlug';
import { scaleSlug } from '../../../app/src/music/chordSlug';
const AC = { hex: accent, rgba: (s: number, a: number) => { const h = accent(s); const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; } };
export interface ScalePage { root: string; type: ScaleType; slug: string; name: string; notes: string[]; svg: string; uke: string }
export function scalePages(): ScalePage[] {
  const out: ScalePage[] = [];
  for (const [type] of SCALE_TYPES) for (const root of SHARP_NOTES) {
    out.push({ root, type, slug: scaleSlug(root, type), name: SCALE_NAME_ES[type], notes: scaleNotes(root, type),
      svg: scaleDiagramSvg(root, type, 'guitar', 'english', AC), uke: scaleDiagramSvg(root, type, 'ukulele', 'english', AC) });
  }
  return out;
}

const UKE_QUALITIES = ['', 'm', '7', 'm7', 'maj7', '6', 'm6', '9', 'sus2', 'sus4', 'add9', 'dim', 'dim7', 'aug'];
export interface UkePage { chord: string; slug: string; quality: string; notes: string[]; svg: string; shape: string }
export function ukePages(): UkePage[] {
  const out: UkePage[] = [];
  for (const q of UKE_QUALITIES) for (const chord of explorerChordList(q)) {
    const notes = getChordNotes(chord);
    if (!notes.length) continue;
    const shape = ukuleleShape(chord);
    out.push({ chord, slug: chordSlug(chord), quality: q, notes, svg: chordDiagramSvg(chord, 'ukulele', { accent }), shape: shape.map((f) => (f < 0 ? 'x' : String(f))).join(shape.some((f) => f > 9) ? '-' : '') });
  }
  return out;
}
import { ukuleleShape } from '../../../app/src/music/voicings';
