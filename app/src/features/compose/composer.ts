// Rincón de composición: traslado fiel de COMPOSER_MOODS, romanToChord y composerSheet de Trasteo clásico.
import { SHARP_NOTES, keyUsesFlats, spellPc } from '../../music/notes';

export interface ComposerMood { name: string; style: string; minor: boolean; progs: string[][] }
export const COMPOSER_MOODS: Record<string, ComposerMood> = {
  alegre: { name: 'Alegre / pop', style: 'pop', minor: false, progs: [['I', 'V', 'vi', 'IV'], ['I', 'IV', 'V', 'IV'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'V']] },
  melancolica: { name: 'Melancólica', style: 'ballad', minor: true, progs: [['i', 'VI', 'III', 'VII'], ['i', 'iv', 'VII', 'III'], ['i', 'VI', 'iv', 'V'], ['i', 'v', 'VI', 'iv']] },
  balada: { name: 'Balada romántica', style: 'ballad', minor: false, progs: [['I', 'vi', 'IV', 'V'], ['I', 'V/7', 'vi', 'IV'], ['IV', 'V', 'iii', 'vi'], ['I', 'iii', 'vi', 'IV']] },
  epica: { name: 'Épica / rock', style: 'rock', minor: true, progs: [['i', 'VII', 'VI', 'VII'], ['i', 'VI', 'VII', 'i'], ['I', 'bVII', 'IV', 'I'], ['i', 'III', 'VII', 'VI']] },
  flamenca: { name: 'Flamenca / andaluza', style: 'rumba', minor: true, progs: [['i', 'VII', 'VI', 'V'], ['iv', 'III', 'II', 'I*'], ['i', 'VII', 'VI', 'V', 'V', 'VI', 'VII', 'i']] },
  latina: { name: 'Latina', style: 'cumbia', minor: true, progs: [['i', 'iv', 'V', 'i'], ['I', 'V', 'V', 'I'], ['i', 'VII', 'III', 'V']] },
  blues: { name: 'Blues', style: 'blues', minor: false, progs: [['I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7']] },
  jazz: { name: 'Jazz suave / bossa', style: 'bossa', minor: false, progs: [['ii7', 'V7', 'Imaj7', 'Imaj7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['iii7', 'vi7', 'ii7', 'V7']] },
};

const ROMAN: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
const ROMAN_MINOR: Record<string, number> = { I: 0, II: 2, III: 3, IV: 5, V: 7, VI: 8, VII: 10 };
const PC = (n: string) => (SHARP_NOTES as readonly string[]).indexOf(n);

export function romanToChord(rn: string, keyRoot: string, minorKey: boolean): string {
  if (rn === 'V/7') return SHARP_NOTES[(PC(keyRoot) + 4) % 12] + 'm';
  let s = rn, flat = false;
  if (s.startsWith('b')) { flat = true; s = s.slice(1); }
  const star = s.endsWith('*'); if (star) s = s.slice(0, -1);
  const m = s.match(/^(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/);
  if (!m) return keyRoot;
  const numeral = m[1]!, ext = m[2]!;
  const up = numeral.toUpperCase();
  let semi = (minorKey ? ROMAN_MINOR : ROMAN)[up]!;
  if (star) semi = minorKey ? 7 : semi;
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

export const moodChords = (mood: string, key: string, i: number): string[] => {
  const md = COMPOSER_MOODS[mood]!;
  return (md.progs[i] ?? md.progs[0]!).map((rn) => romanToChord(rn, key.replace(/m$/, ''), md.minor));
};

/** La letra con dos acordes por frase (a mitad de cada una), como composerSheet. */
export function composerSheet(lyrics: string, chords: string[]): string {
  if (!chords.length) return lyrics;
  let ci = 0;
  return lyrics.split('\n').map((l) => {
    if (!l.trim()) return '';
    if (/^\s*[[(]?[A-Za-zÁÉÍÓÚáéíóú ]+[\])]?:\s*$/.test(l)) return l.trim();
    const words = l.trim().split(/\s+/);
    const mid = Math.max(1, Math.ceil(words.length / 2));
    const a = chords[ci % chords.length], b = chords[(ci + 1) % chords.length];
    ci += 2;
    return `[${a}]${words.slice(0, mid).join(' ')} [${b}]${words.slice(mid).join(' ')}`.trim();
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}

export const COMPOSER_KEY = 'trasteo_composer_v1';
export interface ComposerDraft { lyrics: string; title: string; mood: string; key: string; custom?: string[] }
export function readDraft(): ComposerDraft {
  try {
    const d = JSON.parse(localStorage.getItem(COMPOSER_KEY) || '{}') as Partial<ComposerDraft>;
    return { lyrics: d.lyrics ?? '', title: d.title ?? '', mood: d.mood && COMPOSER_MOODS[d.mood] ? d.mood : 'alegre', key: d.key && PC(d.key) >= 0 ? d.key : 'C', custom: Array.isArray(d.custom) ? d.custom : undefined };
  } catch { return { lyrics: '', title: '', mood: 'alegre', key: 'C' }; }
}
export function saveDraft(d: ComposerDraft): void { try { localStorage.setItem(COMPOSER_KEY, JSON.stringify(d)); } catch { /* lleno */ } }
