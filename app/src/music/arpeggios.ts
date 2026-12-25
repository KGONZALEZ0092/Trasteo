// Diccionario de acordes y arpegios por ritmo: traslado fiel de la app actual (prefRoot, getChordBassStrings,
// arpStepTargets, buildArpeggioTabHtml, playRhythmArpeggio y la lista de renderChordExplorer).
import { ukuleleShape } from './voicings';
import { normalizeRoot, SHARP_NOTES } from './notes';
import { getChordFretShape, type FretShape } from './voicings';
import type { ArpStep, RhythmArpeggio } from './arpeggioData';

export * from './arpeggioData';

const PREF_NAME: Record<string, string> = { 'A#': 'Bb', 'D#': 'Eb', 'G#': 'Ab' };
/** Nombre preferido de una raíz (Sib, Mib y Lab en lugar de La#, Re# y Sol#). */
export const prefRoot = (root: string): string => { const r = normalizeRoot(root); return PREF_NAME[r] ?? r; };

/** Los 24 acordes del diccionario: las 12 raíces en mayor y menor. */
export const explorerChordList = (quality?: string): string[] =>
  quality === undefined || quality === 'Mm' ? SHARP_NOTES.flatMap((r) => [prefRoot(r), prefRoot(r) + 'm']) : SHARP_NOTES.map((r) => prefRoot(r) + quality);
/** Tipos de acorde del diccionario (el motor de digitaciones los calcula todos). */
export const EXPLORER_QUALITIES: [string, string][] = [
  ['Mm', 'Mayores y menores'], ['', 'Mayores'], ['m', 'Menores'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'], ['6', '6'], ['m6', 'm6'],
  ['9', '9'], ['m9', 'm9'], ['maj9', 'maj9'], ['add9', 'add9'], ['sus2', 'sus2'], ['sus4', 'sus4'], ['7sus4', '7sus4'],
  ['11', '11'], ['13', '13'], ['5', '5 (quinta)'], ['dim', 'dim'], ['dim7', 'dim7'], ['m7b5', 'm7b5'], ['aug', 'aug'],
];

/** Acordes de la barra «Acorde base» de los arpegios. */
export const ARPEGGIO_QUICK_CHORDS = ['C', 'G', 'Am', 'F', 'Dm', 'Em', 'D', 'A', 'E7'];

/** Cuerdas del bajo principal y del alterno (las dos más graves que suenan en la forma). */
export function getChordBassStrings(chord: string, override?: FretShape | null): { primary: number; secondary: number; shape: FretShape } {
  const shape = override || getChordFretShape(chord) || [-1, 3, 2, 0, 1, 0];
  const activeIdx: number[] = [];
  shape.forEach((f, idx) => { if (f >= 0) activeIdx.push(idx); });
  const primary = activeIdx.length ? activeIdx[0]! : 1;
  const secondary = activeIdx.length > 1 ? activeIdx[1]! : Math.min(2, primary + 1);
  return { primary, secondary, shape };
}

export function arpStepTargets(step: ArpStep, primary: number, secondary: number): number[] {
  if (step == null) return [];
  const one = (x: number | 'B' | 'B2') => (x === 'B' ? primary : x === 'B2' ? secondary : x);
  return Array.isArray(step) ? step.map(one) : [one(step)];
}

/** Tablatura del arpegio sobre el acorde, como en la app actual (mismo HTML). */
export function buildArpeggioTabHtml(arp: RhythmArpeggio, chord: string, override?: FretShape | null): string {
  const stringNames = ['e', 'B', 'G', 'D', 'A', 'E'];
  const { primary, secondary, shape } = getChordBassStrings(chord, override);
  const cols = arp.steps.map((step) => arpStepTargets(step, primary, secondary));
  const rowsHtml = stringNames.map((sName, rowIdx) => {
    const stringIndex = 5 - rowIdx;
    const fretVal = Math.max(0, shape[stringIndex] ?? 0);
    const cells = cols.map((targets) => (targets.includes(stringIndex)
      ? `<span class="inline-block w-5 text-center font-extrabold text-amber-400">${fretVal}</span>`
      : `<span class="inline-block w-5 text-center text-zinc-600">-</span>`)).join('');
    return `<div class="leading-tight whitespace-nowrap"><span class="inline-block w-4 text-zinc-400 font-bold">${sName}|</span>${cells}<span class="text-zinc-500">|</span></div>`;
  }).join('');
  return `<div class="bg-zinc-950 text-zinc-100 rounded-xl p-2.5 font-mono text-[11px] overflow-x-auto border border-zinc-800">${rowsHtml}</div>`;
}

export interface PluckEvent { freq: number; duration: number; delay: number; velocity: number }

/** Notas que suenan al pulsar «Escuchar»: el patrón dos veces, en «Lento» a 1,6 veces el tiempo. */
export function arpeggioSchedule(arp: RhythmArpeggio, chord: string, slow: boolean): PluckEvent[] {
  return arpeggioScheduleStrings(arp, chord, slow).map(({ string: _s, ...p }) => p);
}

/** Igual que arpeggioSchedule, indicando además en qué cuerda (0 = Mi grave) suena cada nota. */
/** slow: true = lento (×1,6 el paso), o un factor del paso (0,8 = rápido). uke: adaptado al ukelele (ver abajo). */
export function arpeggioScheduleStrings(arp: RhythmArpeggio, chord: string, slow: boolean | number, uke = false, override?: FretShape | null): (PluckEvent & { string: number })[] {
  const openMidi = [40, 45, 50, 55, 59, 64];
  const { primary, secondary, shape } = getChordBassStrings(chord, override);
  const stepSec = arp.stepMs * (typeof slow === 'number' ? slow : slow ? 1.6 : 1) / 1000;
  if (uke) return ukeArpeggio(arp, chord, primary, secondary, stepSec);
  const out: (PluckEvent & { string: number })[] = [];
  [0, 1].forEach((rep) => arp.steps.forEach((step, idx0) => {
    const idx = idx0 + rep * arp.steps.length;
    arpStepTargets(step, primary, secondary).forEach((strIdx, subIdx) => {
      if (override && (shape[strIdx] ?? -1) < 0) return; // forma elegida: una cuerda apagada no suena
      const fret = Math.max(0, shape[strIdx] ?? 0);
      const midi = (openMidi[strIdx] || 52) + fret;
      const isBass = strIdx <= 2;
      out.push({ freq: 440 * Math.pow(2, (midi - 69) / 12), duration: isBass ? 0.95 : 0.72, delay: idx * stepSec + subIdx * 0.012, velocity: isBass ? 0.14 : 0.105, string: strIdx });
    });
  }));
  return out;
}

/** Ukelele (Sol4 Do4 Mi4 La4, re-entrante) con su propia digitación del acorde. El pulgar alterna entre la 3ª (Do,
 *  la más grave) y la 4ª (Sol); los dedos de la guitarra pasan a las cuerdas del ukelele: i → 4ª, m → 2ª, a → 1ª.
 *  La cuerda va con +2 (2–5) para que el motor de guitarra la trate como una cuerda aguda. */
const UKE_OPEN = [67, 60, 64, 69];
function ukeArpeggio(arp: RhythmArpeggio, chord: string, primary: number, secondary: number, stepSec: number): (PluckEvent & { string: number })[] {
  const shape = ukuleleShape(chord);
  const map = (g: number) => (g === primary ? 1 : g === secondary ? 0 : g <= 2 ? 1 : g === 3 ? 0 : g === 4 ? 2 : 3);
  const out: (PluckEvent & { string: number })[] = [];
  [0, 1].forEach((rep) => arp.steps.forEach((step, idx0) => {
    const idx = idx0 + rep * arp.steps.length;
    const used = new Set<number>();
    arpStepTargets(step, primary, secondary).forEach((g, subIdx) => {
      const u = map(g); if (used.has(u)) return; used.add(u);
      const midi = UKE_OPEN[u]! + Math.max(0, shape[u] ?? 0);
      out.push({ freq: 440 * Math.pow(2, (midi - 69) / 12), duration: u === 1 ? 0.8 : 0.65, delay: idx * stepSec + subIdx * 0.012, velocity: u === 1 ? 0.13 : 0.105, string: u + 2 });
    });
  }));
  return out;
}
