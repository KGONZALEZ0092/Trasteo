// Diagramas de acordes en SVG: traslado literal de buildChordDiagramSvg() de index.html (mismo SVG, carácter
// a carácter), para guitarra, ukelele, bajo y piano. Los colores del tema llegan con `accent(shade)`.
import { getChordNotes } from './chords';
import { bassShape, getChordFretShape, ukuleleShape, type FretShape } from './voicings';

export type DiagramInstrument = 'guitar' | 'ukulele' | 'bass' | 'piano';
export interface DiagramOptions {
  compact?: boolean;
  darkBoard?: boolean;
  shapeOverride?: FretShape | null;
  leftHanded?: boolean;
  /** Color del tema en hexadecimal (#RRGGBB) para un tono (200, 400, 600…). */
  accent(shade: number): string;
}

export function chordDiagramSvg(chord: string, inst: DiagramInstrument, o: DiagramOptions): string {
  const compact = !!o.compact, darkBoard = !!o.darkBoard, acHex = o.accent;
  const notes = getChordNotes(chord);
  if (inst === 'piano') {
    const whiteNotes = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const activeSet = new Set(notes);
    const w = compact ? 88 : 148;
    const h = compact ? 46 : 76;
    const keyW = w / 7;
    let svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="rounded-lg border border-stone-300 bg-white">`;
    whiteNotes.forEach((wn, i) => {
      const active = activeSet.has(wn);
      svg += `<rect x="${i * keyW}" y="0" width="${keyW}" height="${h}" fill="${active ? acHex(400) : '#FFFFFF'}" stroke="#292524" stroke-width="1"/>`;
    });
    const blackOffsets = [
      { x: keyW * 0.72, n: 'C#' }, { x: keyW * 1.72, n: 'D#' }, { x: keyW * 3.72, n: 'F#' }, { x: keyW * 4.72, n: 'G#' }, { x: keyW * 5.72, n: 'A#' },
    ];
    blackOffsets.forEach((bk) => {
      const active = activeSet.has(bk.n);
      svg += `<rect x="${bk.x}" y="0" width="${keyW * 0.56}" height="${h * 0.58}" fill="${active ? acHex(600) : '#18181B'}" rx="1.5"/>`;
    });
    return svg + `</svg>`;
  }

  const baseStrings = inst === 'ukulele' ? ukuleleShape(chord) : inst === 'bass' ? bassShape(chord) : (o.shapeOverride || getChordFretShape(chord));
  const strings = o.leftHanded ? [...baseStrings].reverse() : baseStrings;
  const positiveFrets = strings.filter((f) => f > 0);
  const minFret = positiveFrets.length > 0 && Math.max(...positiveFrets) > 4 ? Math.min(...positiveFrets) : 1;
  const cols = strings.length;
  const rows = 4;
  const w = compact ? (darkBoard ? 60 : 64) : 108;
  const h = compact ? (darkBoard ? 44 : 54) : 96;
  const padR = compact ? 7 : 12;
  const padX = padR + (minFret > 1 && !darkBoard ? (compact ? 8 : 11) : 0);
  const padY = compact ? 9 : 14;
  const spanW = w - padX - padR;
  const spanH = h - padY - (compact ? 4 : 8);
  const colStep = spanW / Math.max(1, cols - 1);
  const rowStep = spanH / rows;

  const nutStroke = darkBoard ? acHex(200) : '#1C1917';
  const gridStroke = darkBoard ? 'rgba(255,255,255,0.22)' : '#A8A29E';
  const strStroke = darkBoard ? 'rgba(255,255,255,0.45)' : '#57534E';
  const muteColor = darkBoard ? '#FDA4AF' : '#DC2626';
  const openColor = darkBoard ? '#6EE7B7' : '#16A34A';
  const dotFill = darkBoard ? acHex(200) : acHex(600);
  const dotText = darkBoard ? '#09090B' : '#FFFFFF';

  let svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="select-none mx-auto">`;
  if (minFret > 1 && !darkBoard) {
    svg += `<text x="${padX - (compact ? (darkBoard ? 4.5 : 4) : 6)}" y="${padY + rowStep * 0.72}" text-anchor="end" font-size="${compact ? 6 : 7.5}" font-weight="800" fill="${nutStroke}">${minFret}</text>`;
  }
  svg += `<line x1="${padX}" y1="${padY}" x2="${padX + spanW}" y2="${padY}" stroke="${nutStroke}" stroke-width="${minFret > 1 ? '1.3' : '2.2'}"/>`;
  for (let r = 1; r <= rows; r++) {
    const y = padY + r * rowStep;
    svg += `<line x1="${padX}" y1="${y}" x2="${padX + spanW}" y2="${y}" stroke="${gridStroke}" stroke-width="0.9"/>`;
  }
  for (let c = 0; c < cols; c++) {
    const x = padX + c * colStep;
    svg += `<line x1="${x}" y1="${padY}" x2="${x}" y2="${padY + spanH}" stroke="${strStroke}" stroke-width="1"/>`;
    const fret = strings[c]!;
    if (fret < 0) {
      svg += `<text x="${x}" y="${compact ? 6.5 : 9}" text-anchor="middle" font-size="${compact ? 6.5 : 8}" font-weight="800" fill="${muteColor}">×</text>`;
    } else if (fret === 0) {
      svg += `<circle cx="${x}" cy="${compact ? 4.5 : 7}" r="${compact ? 1.7 : 2.5}" fill="none" stroke="${openColor}" stroke-width="1.1"/>`;
    } else {
      const relFret = Math.max(1, Math.min(rows, fret - minFret + 1));
      const cy = padY + (relFret - 0.5) * rowStep;
      const rad = compact ? (darkBoard ? 3.5 : 2.8) : 4.8;
      svg += `<circle cx="${x}" cy="${cy}" r="${rad}" fill="${dotFill}"/>`;
      if (darkBoard && compact) svg += `<text x="${x}" y="${cy + 2.1}" text-anchor="middle" font-size="5.6" font-weight="900" fill="${dotText}">${fret}</text>`;
    }
  }
  return svg + `</svg>`;
}

/** Color del tema actual en #RRGGBB, leyendo la variable CSS --ac-N (acHex de la app actual). */
export function accentHex(shade: number, root: Element = document.documentElement): string {
  const raw = getComputedStyle(root).getPropertyValue('--ac-' + shade).trim().split(/\s+/).map(Number);
  const rgb = raw.length === 3 && raw.every((n) => !isNaN(n)) ? raw : [245, 158, 11];
  return '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** acRgba de la app actual: color de acento con transparencia. */
export function accentRgba(shade: number, alpha: number, root: Element = document.documentElement): string {
  const raw = getComputedStyle(root).getPropertyValue('--ac-' + shade).trim().split(/\s+/).map(Number);
  const rgb = raw.length === 3 && raw.every((n) => !isNaN(n)) ? raw : [245, 158, 11];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}
