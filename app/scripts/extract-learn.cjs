// Copia literalmente los datos de «Aprende» de index.html a src/features/learn/learnData.ts.
const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const s = html.split('\n');
const find = (re) => { const i = s.findIndex((l) => re.test(l)); if (i < 0) throw new Error('No encontrado: ' + re); return i; };
const block = (startRe, endRe) => { const a = find(startRe); let b = a; while (!endRe.test(s[b])) b++; return s.slice(a, b + 1).join('\n'); };
const ded = (t) => t.replace(/^        /gm, '');
const L = block(/^        const LESSONS = \[/, /^        \];/);
const LE = block(/^        const LESSONS_EN = \{/, /^        \};/);
const P = block(/^        const LEARN_PATH = \[/, /^        \];/);
const LO = block(/^        const LEVEL_OPTIONS = \[/, /^        \];/);
const EI = block(/^        const EAR_INTERVALS = \[/, /^        \];/);
const EC = s[find(/^        const EAR_CHORDS = /)];
const EL = block(/^        const EAR_LEVELS = \{/, /^        \};/);
let out = `// Datos de «Aprende», copiados literalmente de index.html con scripts/extract-learn.cjs (no se reescriben a mano):
// LESSONS (español), LESSONS_EN (inglés, para los demás idiomas), LEARN_PATH, LEVEL_OPTIONS y el entrenador de oído.
export interface LessonBoard { from?: number; to?: number; pcs?: number[]; strings?: number[]; root?: number; onlyFrets?: number[]; marksOpen?: boolean; custom?: { s: number; f: number; role: string }[]; capoAt?: number }
export interface Lesson {
  id: string; title: string; icon: string; body: string[]; board?: LessonBoard;
  listen?: { label: string; interval: number }[]; listenChords?: { label: string; chord: string }[];
  listenScale?: { root: string; steps: number[]; octave?: number }; progressions?: { label: string; chords: string[] }[];
  quiz: { q: string; options: string[]; answer: number; explain: string }; mic: { type: 'note' | 'chord'; target: string; label: string };
}
export interface LessonEn { title: string; body: string[]; quiz: { q: string; options: string[]; explain: string }; mic: string; listen?: string[]; listenChords?: string[] }
export type PathNodeType = 'lesson' | 'salto' | 'mastil' | 'ear';
export interface PathNodeDef { id: string; type: PathNodeType; ref: string; label: string; diff?: string }
export interface PathUnit { title: string; icon: string; nodes: PathNodeDef[] }
export type EarMode = 'intervals' | 'chords' | 'degrees';

`;
out += ded(L).replace('const LESSONS = [', 'export const LESSONS: Lesson[] = [') + '\n';
out += ded(LE).replace('const LESSONS_EN = {', 'export const LESSONS_EN: Record<string, LessonEn> = {') + '\n';
out += ded(P).replace('const LEARN_PATH = [', 'export const LEARN_PATH: PathUnit[] = [') + '\n';
out += ded(LO).replace('const LEVEL_OPTIONS = [', 'export const LEVEL_OPTIONS: [string, number][] = [') + '\n';
out += ded(EI).replace('const EAR_INTERVALS = [', 'export const EAR_INTERVALS: [number, string][] = [') + '\n';
out += ded(EC).replace('const EAR_CHORDS = ', 'export const EAR_CHORDS: [string, string][] = ') + '\n';
out += ded(EL).replace('const EAR_LEVELS = {', 'export const EAR_LEVELS: Record<EarMode, (number | string)[][]> = {') + '\n';
fs.writeFileSync(path.resolve(__dirname, '../src/features/learn/learnData.ts'), out);
console.log('learnData.ts:', out.split('\n').length, 'líneas');
