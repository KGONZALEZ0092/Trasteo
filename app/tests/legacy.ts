// Carga funciones de la app actual (../index.html) en un contexto aislado de Node para compararlas
// con su traslado a TypeScript. Se extraen por nombre con un analizador de JavaScript (acorn),
// sin ejecutar el resto del script (que necesita el DOM).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import { parse } from 'acorn';

const here = dirname(fileURLToPath(import.meta.url));
const LEGACY_HTML = resolve(here, '../../index.html');

export const LEGACY_FUNCTIONS = [
  'normalizeRoot', 'parseChordSymbol', 'transposeChord', 'keyUsesFlats', 'spellPc', 'respellChord', 'formatChordDisplay', 'noteToFreq',
  'getChordNotes', 'chordPitchClasses', 'chordQualityKey', 'getChordVoicings', 'getChordFretShape', 'voicingFreqs', 'ukuleleShape', 'bassShape',
  'simplifyChord', 'easyScore', 'bestEasyCapo',
  'rawContentToBracketed', 'importCleanToken', 'importNormalizeChord', 'importParseChordLine', 'importMergeLine', 'convertChordsOverLyrics',
  'importDetectKey', 'normStripAnnotations', 'normChordToken', 'normParseChordLine', 'normalizeSongContent', 'transposeTabLine',
  'normalizeTextForMatch', 'slugifyPublicPath', 'displaySongTitle', 'mapSupabaseSongRow', 'ensureSongVersions',
  'buildChordDiagramSvg', 'encodeShareToken', 'decodeShareToken', 'cleanTagLabel',
  'validateSongSubmission', 'buildPublicSongPath', 'isoWeekKey', 'currentWeeklyChallenge', 'ocrLinesFromData', 'ocrRebuildLayout',
  'dailyPointsFor', 'reqKey', 'detectPitchMPM', 'romanToChord', 'circleName',
  'prefRoot', 'getChordBassStrings', 'arpStepTargets', 'buildArpeggioTabHtml', 'playRhythmArpeggio',
  'escapeHtml', 'noteNameFromPc', 'lessonFretboardSvg', 'lessonPlayPos', 'lessonPlayInterval', 'lessonPlayScale', 'lessonPlayChordName', 'earPlay', 'earLabel', 'earFreq',
  'pathIsDone', 'pathStartIndex', 'pathNodeUnlocked', 'pathNextNodes', 'applyLessonLanguage', 'achievementData', 'detectPitchAutocorrelation', 'ghMicChroma', 'ghChordTemplateScore',
  'rhythmChordAt', 'rhythmStrumAt', 'stopRhythmDemo', 'playRhythmDemo', 'rhythmGridHtml', 'handAnimSvg', 'chgLevel', 'changesSparkline',
] as const;

const LEGACY_CONSTS = [
  'SHARP_NOTES', 'FLAT_TO_SHARP', 'NOTE_TO_LATIN', 'FLAT_NOTES', 'FLAT_TO_LATIN', 'CHORD_SHAPES_GUITAR', 'GTR_OPEN_MIDI', 'OPEN_VOICINGS',
  'E_SHAPES', 'A_SHAPES', 'UKE_TUNING', 'BASS_TUNING', 'UKE_COMMON', 'EASY_CHORDS', 'IMPORT_CHORD_RE', 'IMPORT_LATIN_RE', 'IMPORT_LATIN_MAP',
  'IMPORT_FILLER_RE', 'NORM_LATIN_RE', 'NORM_LATIN_MAP', 'normCache', 'WEEKLY_CHALLENGES', 'tunerNsdfBuf', 'GUITAR_TUNINGS',
  'PC', 'ROMAN', 'ROMAN_MINOR', 'PREF_NAME', 'LESSONS', 'LESSONS_EN', 'LESSONS_ES_COPY', 'LEARN_PATH', 'PATH_NODES', 'LEVEL_OPTIONS', 'EAR_INTERVALS', 'EAR_CHORDS', 'EAR_LEVELS', 'ear', 'ACHIEVEMENTS', 'RHYTHM_ARPEGGIOS', 'ARPEGGIO_CATS', 'SCALE_INTERVALS', 'CIRCLE_OF_FIFTHS_MAJOR', 'CIRCLE_OF_FIFTHS_MINOR', 'CIRCLE_NAME', 'CIRCLE_OF_FIFTHS_SIGNATURES',
  'RHYTHM_CATS', 'RHYTHM_LIBRARY', 'rhythmDemoTimers', 'CHANGE_PAIRS',
];

type AnyFn = (...args: never[]) => unknown;
export type Legacy = Record<(typeof LEGACY_FUNCTIONS)[number], AnyFn> & { setNotation(n: 'english' | 'latin'): void; setLeftHanded(on: boolean): void; GUITAR_TUNINGS: Record<string, { name: string; midi: number[] }>; SCALE_INTERVALS: unknown; CIRCLE_OF_FIFTHS_MAJOR: unknown; CIRCLE_OF_FIFTHS_MINOR: unknown; CIRCLE_OF_FIFTHS_SIGNATURES: unknown; ROMAN: unknown; ROMAN_MINOR: unknown; RHYTHM_ARPEGGIOS: unknown; ARPEGGIO_CATS: unknown; arpeggioPlucks(chord: string, slow: boolean, id: string): unknown; run(src: string): unknown; takePlucks(): unknown; takeTimers(): number[] };

let cached: Legacy | null = null;

export function loadLegacy(): Legacy {
  if (cached) return cached;
  const html = readFileSync(LEGACY_HTML, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
  const main = scripts.reduce((a, b) => (b.length > a.length ? b : a));
  const ast = parse(main, { ecmaVersion: 'latest', sourceType: 'script' }) as unknown as {
    body: { type: string; start: number; end: number; id?: { name: string }; declarations?: { id: { name?: string } }[] }[];
  };
  const wanted = new Set<string>([...LEGACY_FUNCTIONS, ...LEGACY_CONSTS]);
  const found = new Set<string>();
  const chunks: string[] = [];
  for (const node of ast.body) {
    const names = node.type === 'FunctionDeclaration' ? [node.id!.name] : node.type === 'VariableDeclaration' ? node.declarations!.map((d) => d.id.name ?? '') : [];
    const hit = names.filter((n) => wanted.has(n));
    if (!hit.length) continue;
    hit.forEach((n) => found.add(n));
    chunks.push(main.slice(node.start, node.end));
  }
  const missing = [...wanted].filter((n) => !found.has(n));
  if (missing.length) throw new Error('No se encuentran en index.html: ' + missing.join(', '));
  const code = `var notationSystem = 'english';\nvar leftHanded = false;\nfunction acHex(shade) { return '#AC' + shade; }\n` +
    `var activeArpeggioId = null, explorerSelectedChord = 'C', arpeggioSlow = false, __plucks = [];\nfunction renderRhythmArpeggios() {}\nvar myScores = {}, uiLanguage = 'es', ghMicChromaAnalyser = null, ghMicFreqBuf = null;\nfunction ensureAudio() {}\nfunction playChordAudio(c) { __plucks.push({ chordAudio: c }); }\nfunction playAcousticString(freq, duration, delay, velocity) { __plucks.push({ freq, duration, delay, velocity }); }\nfunction playGameDrum(drum, delay, velocity) { __plucks.push({ drum, delay, velocity }); }\nvar __timers = [];\nfunction setTimeout(fn, ms) { __timers.push(ms); return __timers.length; }\nfunction clearTimeout() {}\nvar document = { querySelectorAll() { return []; }, getElementById() { return null; } };\n` + `${chunks.join('\n')}\n` +
    `globalThis.__legacy = { setNotation(n) { notationSystem = n; }, setLeftHanded(on) { leftHanded = on; }, GUITAR_TUNINGS, SCALE_INTERVALS, CIRCLE_OF_FIFTHS_MAJOR, CIRCLE_OF_FIFTHS_MINOR, CIRCLE_OF_FIFTHS_SIGNATURES, ROMAN, ROMAN_MINOR, RHYTHM_ARPEGGIOS, ARPEGGIO_CATS, run(src) { return eval(src); }, takePlucks() { const p = __plucks; __plucks = []; return p; }, takeTimers() { const t = __timers; __timers = []; return t; }, arpeggioPlucks(chord, slow, id) { explorerSelectedChord = chord; arpeggioSlow = slow; __plucks = []; playRhythmArpeggio(id); return __plucks; }, ${LEGACY_FUNCTIONS.join(', ')} };`;
  const ctx = vm.createContext({ TextEncoder, TextDecoder, btoa, atob, Float32Array });
  vm.runInContext(code, ctx, { filename: 'index.html (legacy)' });
  cached = (ctx as { __legacy: Legacy }).__legacy;
  return cached;
}

/** Código fuente de las declaraciones de nivel superior de index.html con esos nombres (funciones y variables),
 *  en su orden original, para montar otros contextos aislados. */
export function extractLegacyCode(names: readonly string[]): string {
  const html = readFileSync(LEGACY_HTML, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
  const main = scripts.reduce((a, b) => (b.length > a.length ? b : a));
  const ast = parse(main, { ecmaVersion: 'latest', sourceType: 'script' }) as unknown as {
    body: { type: string; start: number; end: number; id?: { name: string }; declarations?: { id: { name?: string } }[] }[];
  };
  const wanted = new Set(names), found = new Set<string>(), chunks: string[] = [];
  for (const node of ast.body) {
    const ns = node.type === 'FunctionDeclaration' ? [node.id!.name] : node.type === 'VariableDeclaration' ? node.declarations!.map((d) => d.id.name ?? '') : [];
    const hit = ns.filter((n) => wanted.has(n));
    if (!hit.length) continue;
    hit.forEach((n) => found.add(n));
    chunks.push(main.slice(node.start, node.end));
  }
  const missing = [...wanted].filter((n) => !found.has(n));
  if (missing.length) throw new Error('No se encuentran en index.html: ' + missing.join(', '));
  return chunks.join('\n');
}

/** Convierte valores del contexto aislado (arrays y objetos de otro «realm») para compararlos. */
export const plain = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
