// Escalas, círculo de quintas y constructor de progresiones.
// Traslado fiel de index.html: SCALE_INTERVALS, getCurrentScaleNotes, renderScaleDiagram (SVG), CIRCLE_OF_FIFTHS_*,
// circleName, renderFifthsWheel (SVG, resumen y acordes de la familia), ROMAN, romanToChord, y la detección de
// acordes por cromagrama de toggleFifthsMic. Los dibujos se generan como texto SVG, igual que en la actual.
import { formatChordDisplay, keyUsesFlats, normalizeRoot, SHARP_NOTES, spellPc, type NotationSystem } from './notes';

export type ScaleType = 'major' | 'minor' | 'pent_minor' | 'pent_major' | 'blues';
export type ScaleInstrument = 'guitar' | 'piano' | 'ukulele' | 'bass';

export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pent_minor: [0, 3, 5, 7, 10],
  pent_major: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
};
/** Orden del desplegable y clave de traducción de cada tipo (como en la actual). */
export const SCALE_TYPES: [ScaleType, string][] = [
  ['pent_minor', 'pentMinor'], ['pent_major', 'pentMajor'], ['major', 'major'], ['minor', 'minor'], ['blues', 'blues'],
];

const sharpIdx = (n: string) => (SHARP_NOTES as readonly string[]).indexOf(n);

export function scaleNotes(root: string, type: ScaleType): string[] {
  const rootIdx = Math.max(0, sharpIdx(normalizeRoot(root)));
  const intervals = SCALE_INTERVALS[type] ?? SCALE_INTERVALS.pent_minor;
  return intervals.map((iv) => SHARP_NOTES[(rootIdx + iv) % 12]!);
}

/** Paleta de acento: tono (hex) y con transparencia (rgba). */
export interface Accent { hex(shade: number): string; rgba(shade: number, alpha: number): string }

/** SVG del mástil (guitarra, ukelele, bajo) o del teclado (piano) con las notas de la escala. */
export function scaleDiagramSvg(root: string, type: ScaleType, instrument: ScaleInstrument, notation: NotationSystem, ac: Accent): string {
  const show = (n: string) => formatChordDisplay(n, notation);
  const noteSet = new Set(scaleNotes(root, type));
  if (instrument === 'piano') {
    const white = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const w = 320, h = 84, kw = w / 7;
    let svg = `<svg viewBox="0 0 ${w} ${h}" class="w-full max-w-md mx-auto rounded-xl border border-stone-300 bg-white">`;
    white.forEach((wn, i) => {
      const isRoot = wn === root;
      const inScale = noteSet.has(wn);
      svg += `<rect x="${i * kw}" y="0" width="${kw}" height="${h}" fill="${isRoot ? ac.hex(600) : inScale ? ac.hex(200) : '#FFFFFF'}" stroke="#292524" stroke-width="1"/>`;
      if (inScale) svg += `<text x="${i * kw + kw / 2}" y="${h - 10}" text-anchor="middle" font-size="10" font-weight="800" fill="#1C1917">${show(wn)}</text>`;
    });
    const blacks = [{ x: kw * 0.72, n: 'C#' }, { x: kw * 1.72, n: 'D#' }, { x: kw * 3.72, n: 'F#' }, { x: kw * 4.72, n: 'G#' }, { x: kw * 5.72, n: 'A#' }];
    blacks.forEach((bk) => {
      const isRoot = bk.n === root;
      const inScale = noteSet.has(bk.n);
      svg += `<rect x="${bk.x}" y="0" width="${kw * 0.56}" height="${h * 0.58}" rx="2" fill="${isRoot ? ac.hex(700) : inScale ? ac.hex(500) : '#18181B'}"/>`;
    });
    return svg + `</svg>`;
  }
  const openStrings = instrument === 'ukulele' ? ['A', 'E', 'C', 'G'] : instrument === 'bass' ? ['G', 'D', 'A', 'E'] : ['E', 'B', 'G', 'D', 'A', 'E'];
  const frets = 12;
  const w = 440, h = openStrings.length * 24 + 32;
  const padL = 28, padT = 27;
  const fw = (w - padL - 12) / frets;
  const sh = (h - padT - 13) / Math.max(1, openStrings.length - 1);
  let svg = `<svg viewBox="0 0 ${w} ${h}" class="w-full min-w-[340px] select-none">`;
  for (let f = 0; f <= frets; f++) {
    const x = padL + f * fw;
    svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + sh * (openStrings.length - 1)}" stroke="${f === 0 ? '#1C1917' : '#A8A29E'}" stroke-width="${f === 0 ? 3 : 1}"/>`;
    if ([3, 5, 7, 9, 12].includes(f)) svg += `<text x="${x - fw / 2}" y="11" text-anchor="middle" font-size="11" font-weight="700" fill="#78716C">${f}</text>`;
  }
  openStrings.forEach((openNote, sIdx) => {
    const y = padT + sIdx * sh;
    const openIdx = sharpIdx(openNote);
    svg += `<line x1="${padL}" y1="${y}" x2="${padL + frets * fw}" y2="${y}" stroke="#57534E" stroke-width="1.2"/>`;
    for (let f = 0; f <= frets; f++) {
      const note = SHARP_NOTES[(openIdx + f) % 12]!;
      if (!noteSet.has(note)) continue;
      const cx = f === 0 ? padL - 14 : padL + (f - 0.5) * fw;
      const isRoot = note === root;
      svg += `<circle cx="${cx}" cy="${y}" r="11.5" fill="${isRoot ? ac.hex(600) : '#18181B'}"/>`;
      svg += `<text x="${cx}" y="${y + 4}" text-anchor="middle" font-size="${show(note).length > 2 ? 8.5 : 11.5}" font-weight="800" fill="#FFFFFF">${show(note)}</text>`;
    }
  });
  return svg + `</svg>`;
}

// ---------- Círculo de quintas ----------
export const CIRCLE_OF_FIFTHS_MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];
export const CIRCLE_OF_FIFTHS_MINOR = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m', 'Fm', 'Cm', 'Gm', 'Dm'];
const CIRCLE_NAME: Record<string, string> = { 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb', 'D#m': 'Ebm', 'A#m': 'Bbm' };
/** Nombres habituales en el círculo: Reb, Lab, Mib, Sib (Db, Ab, Eb, Bb) y Mibm, Sibm. */
export const circleName = (c: string): string => CIRCLE_NAME[c] ?? c;
export const CIRCLE_OF_FIFTHS_SIGNATURES = ['0', '1#', '2#', '3#', '4#', '5#', '6#', '5b', '4b', '3b', '2b', '1b'];

export type FifthsMode = 'major' | 'minor';

/** setFifthsMode: al cambiar de modo, la tonalidad pasa a su relativa en la misma posición. */
export function fifthsRootForMode(root: string, mode: FifthsMode): string {
  const list = mode === 'minor' ? CIRCLE_OF_FIFTHS_MINOR : CIRCLE_OF_FIFTHS_MAJOR;
  if (list.includes(root)) return root;
  const other = mode === 'minor' ? CIRCLE_OF_FIFTHS_MAJOR : CIRCLE_OF_FIFTHS_MINOR;
  return list[Math.max(0, other.indexOf(root))]!;
}

export interface FamilyChord { deg: string; chord: string; role: string }
export interface FifthsInfo {
  root: string; activeIdx: number; prevIdx: number; nextIdx: number; signature: string;
  /** Relativa mayor o menor (texto en español; la interfaz lo traduce). */
  relative: { chord: string; label: string };
  family: FamilyChord[];
}

export function fifthsInfo(rootIn: string, mode: FifthsMode): FifthsInfo {
  const isMin = mode === 'minor';
  const list = isMin ? CIRCLE_OF_FIFTHS_MINOR : CIRCLE_OF_FIFTHS_MAJOR;
  let activeIdx = list.indexOf(rootIn);
  if (activeIdx === -1) {
    const alt = (isMin ? CIRCLE_OF_FIFTHS_MAJOR : CIRCLE_OF_FIFTHS_MINOR).indexOf(rootIn);
    activeIdx = alt !== -1 ? alt : 0;
  }
  const prevIdx = (activeIdx + 11) % 12, nextIdx = (activeIdx + 1) % 12;
  const M = CIRCLE_OF_FIFTHS_MAJOR, m = CIRCLE_OF_FIFTHS_MINOR;
  const majI = M[activeIdx]!, majIV = M[prevIdx]!, majV = M[nextIdx]!, minVi = m[activeIdx]!, minIi = m[prevIdx]!, minIii = m[nextIdx]!;
  const family = isMin
    ? [{ deg: 'i', chord: minVi, role: 'Tónica' }, { deg: 'iv', chord: minIi, role: 'Subdom.' }, { deg: 'v', chord: minIii, role: 'Domin.' },
      { deg: 'III', chord: majI, role: 'Relativo' }, { deg: 'VI', chord: majIV, role: 'Sexto' }, { deg: 'VII', chord: majV, role: 'Séptimo' }]
    : [{ deg: 'I', chord: majI, role: 'Tónica' }, { deg: 'IV', chord: majIV, role: 'Subdom.' }, { deg: 'V', chord: majV, role: 'Domin.' },
      { deg: 'vi', chord: minVi, role: 'Relativo' }, { deg: 'ii', chord: minIi, role: 'Segundo' }, { deg: 'iii', chord: minIii, role: 'Tercero' }];
  return {
    root: list[activeIdx]!, activeIdx, prevIdx, nextIdx, signature: CIRCLE_OF_FIFTHS_SIGNATURES[activeIdx] ?? '0',
    relative: isMin ? { chord: majI, label: 'Rel. Mayor' } : { chord: minVi, label: 'Rel. Menor' },
    family,
  };
}

/** SVG del círculo de quintas. Cada tonalidad es un <g data-key="…"> para poder pulsarla. */
export function fifthsWheelSvg(rootIn: string, mode: FifthsMode, notation: NotationSystem, ac: Accent, armadura = 'Armadura'): string {
  const show = (n: string) => formatChordDisplay(n, notation);
  const isMinMode = mode === 'minor';
  const { activeIdx, prevIdx, nextIdx, root: centerChord, signature: sig } = fifthsInfo(rootIn, mode);
  const cx = 160, cy = 160, rOuter = 132, rInner = 86, rCenter = 46;
  const polar = (idx: number, radius: number) => {
    const rad = ((idx * 30 - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };
  const triRadius = isMinMode ? rInner : rOuter;
  const pRoot = polar(activeIdx, triRadius), pSub = polar(prevIdx, triRadius), pDom = polar(nextIdx, triRadius);
  const pRel = polar(activeIdx, isMinMode ? rOuter : rInner);
  let svg = `<svg viewBox="0 0 320 320" class="w-full select-none">`;
  svg += `<defs>
                <radialGradient id="fifthsBgGrad" cx="50%" cy="50%" r="55%">
                    <stop offset="0%" stop-color="#18181B"/>
                    <stop offset="100%" stop-color="#09090B"/>
                </radialGradient>
            </defs>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="154" fill="url(#fifthsBgGrad)" stroke="#27272A" stroke-width="2"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="110" fill="none" stroke="#27272A" stroke-width="1" stroke-dasharray="3 3"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="#27272A" stroke-width="1"/>`;
  svg += `<polygon points="${pRoot.x.toFixed(1)},${pRoot.y.toFixed(1)} ${pSub.x.toFixed(1)},${pSub.y.toFixed(1)} ${pDom.x.toFixed(1)},${pDom.y.toFixed(1)}" fill="${ac.rgba(500, 0.16)}" stroke="${ac.hex(400)}" stroke-width="2.2" stroke-linejoin="round"/>`;
  svg += `<line x1="${pRoot.x.toFixed(1)}" y1="${pRoot.y.toFixed(1)}" x2="${pRel.x.toFixed(1)}" y2="${pRel.y.toFixed(1)}" stroke="#34D399" stroke-width="2" stroke-dasharray="3 2"/>`;
  CIRCLE_OF_FIFTHS_MAJOR.forEach((majChord, idx) => {
    const pos = polar(idx, rOuter);
    const isRoot = !isMinMode && idx === activeIdx;
    const isNeighbor = !isMinMode && (idx === prevIdx || idx === nextIdx);
    const isRel = isMinMode && idx === activeIdx;
    const fill = isRoot ? ac.hex(500) : isRel ? '#10B981' : isNeighbor ? '#292524' : '#18181B';
    const stroke = isRoot ? ac.hex(200) : isRel ? '#6EE7B7' : isNeighbor ? ac.hex(500) : '#3F3F46';
    const textColor = isRoot || isRel ? '#09090B' : '#FAFAFA';
    svg += `<g data-key="${majChord}" class="cursor-pointer">`;
    svg += `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="19" fill="${fill}" stroke="${stroke}" stroke-width="${isRoot || isRel ? 2 : 1.3}"/>`;
    svg += `<text x="${pos.x.toFixed(1)}" y="${(pos.y + 4.5).toFixed(1)}" text-anchor="middle" font-size="${show(circleName(majChord)).length > 3 ? 11 : 13}" font-weight="800" fill="${textColor}">${show(circleName(majChord))}</text>`;
    svg += `</g>`;
  });
  CIRCLE_OF_FIFTHS_MINOR.forEach((minChord, idx) => {
    const pos = polar(idx, rInner);
    const isRoot = isMinMode && idx === activeIdx;
    const isNeighbor = isMinMode && (idx === prevIdx || idx === nextIdx);
    const isRel = !isMinMode && idx === activeIdx;
    const fill = isRoot ? ac.hex(500) : isRel ? '#10B981' : isNeighbor ? '#292524' : '#121215';
    const stroke = isRoot ? ac.hex(200) : isRel ? '#6EE7B7' : isNeighbor ? ac.hex(500) : '#3F3F46';
    const textColor = isRoot || isRel ? '#09090B' : '#D4D4D8';
    svg += `<g data-key="${minChord}" class="cursor-pointer">`;
    svg += `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="15.5" fill="${fill}" stroke="${stroke}" stroke-width="${isRoot || isRel ? 2 : 1.1}"/>`;
    svg += `<text x="${pos.x.toFixed(1)}" y="${(pos.y + 4).toFixed(1)}" text-anchor="middle" font-size="${show(circleName(minChord)).length > 3 ? 9 : 11.5}" font-weight="800" fill="${textColor}">${show(circleName(minChord))}</text>`;
    svg += `</g>`;
  });
  svg += `<circle cx="${cx}" cy="${cy}" r="${rCenter}" fill="#09090B" stroke="${ac.hex(500)}" stroke-width="1.8"/>`;
  svg += `<text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="17" font-weight="800" fill="${ac.hex(200)}">${show(centerChord)}</text>`;
  svg += `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="11" font-weight="700" fill="#D4D4D8">${armadura}: ${sig}</text>`;
  return svg + `</svg>`;
}

// ---------- Grados (romanToChord) ----------
const PC = (n: string) => sharpIdx(normalizeRoot(n));
export const ROMAN: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
export const ROMAN_MINOR: Record<string, number> = { I: 0, II: 2, III: 3, IV: 5, V: 7, VI: 8, VII: 10 };

export function romanToChord(rn: string, keyRoot: string, minorKey: boolean): string {
  if (rn === 'V/7') return SHARP_NOTES[(PC(keyRoot) + 4) % 12] + 'm'; // iii en primera inversión simplificado
  let s = rn, flat = false;
  if (s.startsWith('b')) { flat = true; s = s.slice(1); }
  const star = s.endsWith('*'); if (star) s = s.slice(0, -1);
  const m = s.match(/^(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/);
  if (!m) return keyRoot;
  const numeral = m[1]!, ext = m[2]!;
  const up = numeral.toUpperCase();
  let semi = (minorKey ? ROMAN_MINOR : ROMAN)[up]!;
  if (star) semi = minorKey ? 7 : semi; // en cadencia andaluza, el I* es el acorde mayor de la dominante
  if (flat) semi = (semi + 11) % 12;
  const isMinor = numeral === numeral.toLowerCase();
  const root = spellPc(PC(keyRoot) + semi, keyUsesFlats(keyRoot, minorKey));
  let suf = isMinor ? 'm' : '';
  if (ext === '7') suf = isMinor ? 'm7' : '7';
  if (ext === 'maj7') suf = 'maj7';
  if (star) suf = '';
  if (minorKey && up === 'V' && numeral === 'V' && !ext) suf = '';
  return root + suf;
}

/** Acordes que ofrece el constructor al elegir una casilla (grados de la tonalidad de la escala). */
export const progPickerOptions = (keyRoot: string): string[] => ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'V7'].map((r) => romanToChord(r, keyRoot, false));

/** addChordToProgBuilder: llena la casilla elegida, o la primera vacía, o desplaza la fila. */
export function addToProg(chords: (string | null)[], ch: string, selected: number): (string | null)[] {
  const next = chords.slice();
  if (selected >= 0) { next[selected] = ch; return next; }
  const empty = [0, 1, 2, 3].find((i) => !next[i]);
  if (empty !== undefined) next[empty] = ch;
  else { next.shift(); next.push(ch); }
  return next;
}

// ---------- «Oír acorde»: cromagrama del micrófono (toggleFifthsMic) ----------
/** Mejor tríada mayor o menor para un espectro en dB (getFloatFrequencyData). */
export function chordFromSpectrum(db: Float32Array, sampleRate: number, fftSize: number): { chord: string; score: number } {
  const chroma = new Array<number>(12).fill(0);
  const binHz = sampleRate / fftSize;
  for (let b = 2; b < db.length; b++) {
    const hz = b * binHz;
    if (hz < 75 || hz > 880) continue;
    const v = db[b]!;
    if (v < -68) continue;
    const mag = Math.pow(10, v / 20);
    const midi = Math.round(69 + 12 * Math.log2(hz / 440));
    chroma[((midi % 12) + 12) % 12]! += mag;
  }
  let chord = '', score = 0;
  for (let r = 0; r < 12; r++) {
    const majScore = chroma[r]! * 1.3 + chroma[(r + 4) % 12]! + chroma[(r + 7) % 12]!;
    const minScore = chroma[r]! * 1.3 + chroma[(r + 3) % 12]! + chroma[(r + 7) % 12]!;
    if (majScore > score) { score = majScore; chord = SHARP_NOTES[r]!; }
    if (minScore > score) { score = minScore; chord = SHARP_NOTES[r] + 'm'; }
  }
  return { chord, score };
}

/** Confirma un acorde cuando se repite 8 lecturas seguidas (avisa una vez, en la 8ª). */
export class ChordStabilizer {
  private last = '';
  private count = 0;
  reset(): void { this.last = ''; this.count = 0; }
  push(r: { chord: string; score: number }): string | null {
    if (!(r.score > 0.015 && r.chord)) return null;
    if (r.chord === this.last) this.count++;
    else { this.last = r.chord; this.count = 1; }
    return this.count === 8 ? r.chord : null;
  }
}
