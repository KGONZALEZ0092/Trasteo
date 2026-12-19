// Notas de un acorde y su «cualidad». Traslado fiel de getChordNotes y chordQualityKey (index.html).
import { SHARP_NOTES, parseChordSymbol, sharpIndex } from './notes';

export type ChordQuality = '' | 'm' | '7' | 'm7' | 'maj7' | 'sus2' | 'sus4' | 'dim' | 'm7b5';

export function getChordNotes(chord: string): string[] {
  const { root, suffix } = parseChordSymbol(chord);
  const idx = Math.max(0, sharpIndex(root));
  const s = String(suffix || '').split('/')[0]!.replace(/\(.*?\)/g, '');
  const lower = s.toLowerCase();
  let intervals: number[];
  if (/^(dim|°)/.test(lower)) intervals = lower.includes('7') ? [0, 3, 6, 9] : [0, 3, 6];
  else if (/^(aug|\+)/.test(lower)) intervals = [0, 4, 8];
  else if (lower.includes('sus2')) intervals = [0, 2, 7];
  else if (lower.includes('sus')) intervals = lower.includes('7') ? [0, 5, 7, 10] : [0, 5, 7];
  else if (/^(maj|ma7|ma9|Δ|△)/i.test(s) || /^M(7|9)/.test(s)) intervals = [0, 4, 7, 11];
  else if (/^(m|min|-)/.test(lower)) {
    if (lower.includes('b5')) intervals = [0, 3, 6, 10];
    else if (/[79]/.test(lower)) intervals = [0, 3, 7, 10];
    else if (lower.includes('6')) intervals = [0, 3, 7, 9];
    else intervals = [0, 3, 7];
  } else if (lower.startsWith('add9') || lower.startsWith('add2')) intervals = [0, 4, 7, 14];
  else if (lower.startsWith('9')) intervals = [0, 4, 7, 10, 14];
  else if (lower.includes('7')) intervals = [0, 4, 7, 10];
  else if (lower.startsWith('6')) intervals = [0, 4, 7, 9];
  else intervals = [0, 4, 7];
  return intervals.map((iv) => SHARP_NOTES[(idx + iv) % 12]!);
}

export function chordPitchClasses(chord: string): number[] {
  return getChordNotes(chord)
    .map((n) => sharpIndex(n))
    .filter((n) => n >= 0);
}

export function chordQualityKey(suffix: string): ChordQuality {
  const s = String(suffix || '').split('/')[0]!;
  const l = s.toLowerCase();
  if (/^m7b5|^ø/.test(l)) return 'm7b5';
  if (/^(dim|°)/.test(l)) return 'dim';
  if (l.includes('sus2')) return 'sus2';
  if (l.includes('sus')) return 'sus4';
  if (/^(maj|ma7|δ|△)/i.test(s) || /^M7/.test(s)) return 'maj7';
  if (/^(m|min|-)/.test(l)) return /[79]/.test(l) ? 'm7' : 'm';
  if (/^(7|9|13)/.test(l)) return '7';
  return '';
}
