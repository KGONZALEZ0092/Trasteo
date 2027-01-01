// «Héroe del Mástil»: el juego tipo Guitar Hero. Traslado fiel de la app clásica (index.html: GH_STYLE_CONFIGS,
// RC_DIFFICULTY, ghChordForStep, ghStepPlayable, ghLaneForChord, ghEnsureNotes, ghHitAt, ghScheduleBacking,
// ghPlayStrum, rebuildGamePool…), separado de la pantalla para poder compararlo con el original.
// El tiempo del juego (segundos) empieza en 0 en el primer tiempo del primer compás; antes hay un compás de cuenta atrás.
import { RHYTHM_LIBRARY, type Rhythm } from '../learn/rhythmData';
import { SHARP_NOTES, keyUsesFlats, normalizeRoot, noteToFreq, parseChordSymbol, spellPc } from '../../music/notes';
import { getChordNotes } from '../../music/chords';
import { SCALE_INTERVALS, type ScaleType } from '../../music/scales';

export interface StyleStep { iv: number; suf: string }
export interface GameStyle {
  name: string; group?: string; defaultRoot?: string; beats: number; sub: number; bpm: number; feel: 'ring' | 'short';
  /** Rasgueo por paso: D abajo, U arriba, X apagado, P bajo con el pulgar, R rasgueo flamenco, - silencio. */
  strum: string; accents?: number[];
  /** Batería por paso: k bombo, s caja, h charles, c cajón. */
  drums: string[];
  /** Un acorde por compás (iv: semitonos sobre la tónica). */
  prog: StyleStep[];
  /** Armonía dentro del compás (compases de 12 tiempos): [paso, acorde]. */
  harm?: [number, StyleStep][];
  extra?: StyleStep[];
}

const BASE_STYLES: Record<string, GameStyle> = {
  pop: { name: 'Pop (I–V–vi–IV)', beats: 4, sub: 2, bpm: 96, feel: 'ring',
    strum: 'D-DU-UDU', drums: ['kh', 'h', 'sh', 'h', 'h', 'kh', 'sh', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 7, suf: '' }, { iv: 9, suf: 'm' }, { iv: 5, suf: '' }], extra: [{ iv: 2, suf: 'm' }] },
  rock: { name: 'Rock (corcheas abajo)', beats: 4, sub: 2, bpm: 120, feel: 'short',
    strum: 'DDDDDDDD', accents: [0, 2, 4, 6], drums: ['kh', 'h', 'sh', 'h', 'kh', 'kh', 'sh', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 5, suf: '' }, { iv: 7, suf: '' }, { iv: 5, suf: '' }], extra: [{ iv: 10, suf: '' }, { iv: 9, suf: 'm' }] },
  ballad: { name: 'Balada (I–vi–IV–V)', beats: 4, sub: 2, bpm: 72, feel: 'ring',
    strum: 'D---D-U-', drums: ['k', 'h', 's', 'h', 'h', 'kh', 's', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 9, suf: 'm' }, { iv: 5, suf: '' }, { iv: 7, suf: '' }], extra: [{ iv: 4, suf: 'm' }] },
  folk: { name: 'Country / Folk (bajo-acorde)', beats: 4, sub: 2, bpm: 104, feel: 'short',
    strum: 'P-DUP-DU', drums: ['k', 'h', 's', 'h', 'k', 'h', 's', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 5, suf: '' }, { iv: 0, suf: '' }, { iv: 7, suf: '' }], extra: [{ iv: 9, suf: 'm' }, { iv: 2, suf: '' }] },
  rumba: { name: 'Rumba flamenca (cadencia andaluza)', defaultRoot: 'A', beats: 4, sub: 2, bpm: 100, feel: 'ring',
    strum: 'DUXUDUXU', drums: ['k', 'h', 'c', 'h', 'k', 'k', 'c', 'h'],
    prog: [{ iv: 0, suf: 'm' }, { iv: 10, suf: '' }, { iv: 8, suf: '' }, { iv: 7, suf: '7' }], extra: [{ iv: 5, suf: 'm' }] },
  reggae: { name: 'Reggae (skank en el contratiempo)', beats: 4, sub: 2, bpm: 76, feel: 'short',
    strum: '-U-U-U-U', drums: ['h', 'h', 'h', 'h', 'ks', 'h', 'h', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 5, suf: '' }, { iv: 7, suf: '' }, { iv: 5, suf: '' }], extra: [{ iv: 9, suf: 'm' }, { iv: 2, suf: 'm' }] },
  cumbia: { name: 'Cumbia (golpe y arriba)', beats: 4, sub: 2, bpm: 92, feel: 'short',
    strum: 'XUXUXUXU', drums: ['k', 'h', 'sh', 'h', 'k', 'h', 'sh', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 0, suf: '' }, { iv: 7, suf: '7' }, { iv: 7, suf: '7' }], extra: [{ iv: 5, suf: '' }, { iv: 9, suf: 'm' }, { iv: 2, suf: 'm' }] },
  funky: { name: 'Funk (semicorcheas)', beats: 4, sub: 4, bpm: 92, feel: 'short',
    strum: 'DXUXXUDUXUDXDXUX', accents: [0, 6, 10, 12],
    drums: ['kh', 'h', 'h', 'k', 'sh', 'h', 'h', 'kh', 'h', 'k', 'kh', 'h', 'sh', 'h', 'h', 'h'],
    prog: [{ iv: 0, suf: 'm7' }, { iv: 0, suf: 'm7' }, { iv: 5, suf: '9' }, { iv: 5, suf: '9' }], extra: [{ iv: 3, suf: 'maj7' }, { iv: 7, suf: 'm7' }, { iv: 10, suf: '7' }] },
  blues: { name: 'Blues shuffle (12/8)', beats: 4, sub: 3, bpm: 78, feel: 'short',
    strum: 'D-UD-UD-UD-U', drums: ['kh', '', 'h', 'sh', '', 'h', 'kh', '', 'h', 'sh', '', 'h'],
    prog: [{ iv: 0, suf: '7' }, { iv: 5, suf: '7' }, { iv: 0, suf: '7' }, { iv: 0, suf: '7' }, { iv: 5, suf: '7' }, { iv: 5, suf: '7' }, { iv: 0, suf: '7' }, { iv: 0, suf: '7' }, { iv: 7, suf: '7' }, { iv: 5, suf: '7' }, { iv: 0, suf: '7' }, { iv: 7, suf: '7' }],
    extra: [{ iv: 9, suf: 'm' }, { iv: 3, suf: '' }] },
  bossa: { name: 'Bossa nova (ii–V–I)', beats: 4, sub: 2, bpm: 110, feel: 'ring',
    strum: 'P-UP-UPU', drums: ['kh', 'h', 'h', 'kh', 'kh', 'h', 'h', 'kh'],
    prog: [{ iv: 2, suf: 'm7' }, { iv: 7, suf: '7' }, { iv: 0, suf: 'maj7' }, { iv: 9, suf: '7' }], extra: [{ iv: 5, suf: 'maj7' }] },
  waltz: { name: 'Vals (3/4)', beats: 3, sub: 2, bpm: 96, feel: 'ring',
    strum: 'P-D-D-', drums: ['k', '', 'h', '', 'h', ''],
    prog: [{ iv: 0, suf: '' }, { iv: 0, suf: '' }, { iv: 7, suf: '7' }, { iv: 7, suf: '7' }, { iv: 7, suf: '7' }, { iv: 7, suf: '7' }, { iv: 0, suf: '' }, { iv: 0, suf: '' }],
    extra: [{ iv: 5, suf: '' }, { iv: 9, suf: 'm' }, { iv: 2, suf: 'm' }] },
  balada68: { name: 'Balada 6/8', beats: 2, sub: 3, bpm: 60, feel: 'ring',
    strum: 'D-UDUU', drums: ['kh', 'h', 'h', 'sh', 'h', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 9, suf: 'm' }, { iv: 5, suf: '' }, { iv: 7, suf: '' }], extra: [{ iv: 4, suf: 'm' }] },
};

const EXTRA_STYLES: Record<string, GameStyle> = {
  tangos: { name: 'Tangos flamencos', group: 'Flamenco', beats: 4, sub: 2, bpm: 105, feel: 'ring', strum: 'R-D-X-D-', accents: [0, 2, 4, 6], drums: ['c', '', 'sc', '', 's', '', 'sc', ''],
    prog: [{ iv: 0, suf: 'm' }, { iv: 10, suf: '' }, { iv: 8, suf: '' }, { iv: 7, suf: '' }], extra: [] },
  sevillanas: { name: 'Sevillanas (3/4)', group: 'Flamenco', beats: 3, sub: 2, bpm: 120, feel: 'ring', strum: 'R-D-D-', accents: [0], drums: ['sc', '', 's', '', 's', ''],
    prog: [{ iv: 0, suf: '' }, { iv: 5, suf: '' }, { iv: 7, suf: '7' }, { iv: 0, suf: '' }], extra: [{ iv: 9, suf: 'm' }] },
  solea: { name: 'Soleá (12 tiempos)', group: 'Flamenco', beats: 12, sub: 1, bpm: 100, feel: 'ring', strum: 'DDRDDRDRDRDR', accents: [2, 5, 7, 9, 11],
    drums: ['c', '', 'sc', '', '', 'sc', '', 'sc', '', 'sc', '', 'sc'], prog: [{ iv: 0, suf: '' }],
    harm: [[0, { iv: 0, suf: '' }], [3, { iv: 1, suf: '' }], [6, { iv: 0, suf: '' }], [8, { iv: 1, suf: '' }], [10, { iv: 0, suf: '' }]], extra: [{ iv: 1, suf: '' }, { iv: 5, suf: 'm' }] },
  alegrias: { name: 'Alegrías (12 tiempos)', group: 'Flamenco', beats: 12, sub: 1, bpm: 130, feel: 'ring', strum: 'DDRDDRDRDRDR', accents: [2, 5, 7, 9, 11],
    drums: ['c', '', 'sc', '', '', 'sc', '', 'sc', '', 'sc', '', 'sc'], prog: [{ iv: 0, suf: '' }],
    harm: [[0, { iv: 0, suf: '' }], [2, { iv: 7, suf: '7' }], [9, { iv: 0, suf: '' }]], extra: [{ iv: 7, suf: '7' }, { iv: 5, suf: '' }] },
  buleria: { name: 'Bulería (12 tiempos)', group: 'Flamenco', beats: 12, sub: 1, bpm: 160, feel: 'short', strum: 'RDDRDDRDRDRD', accents: [0, 3, 6, 8, 10],
    drums: ['sc', '', '', 'sc', '', '', 'sc', '', 'sc', '', 'sc', ''], prog: [{ iv: 0, suf: '7' }],
    harm: [[0, { iv: 0, suf: '7' }], [3, { iv: 1, suf: '' }], [6, { iv: 0, suf: '7' }], [8, { iv: 1, suf: '' }], [10, { iv: 0, suf: '7' }]], extra: [{ iv: 1, suf: '' }, { iv: 5, suf: 'm' }] },
  bachata: { name: 'Bachata', group: 'Latino y Sudamérica', beats: 4, sub: 2, bpm: 128, feel: 'short', strum: 'P-DUD-X-', accents: [6], drums: ['k', 'h', 'h', 'h', 'k', 'h', 'sh', 'h'],
    prog: [{ iv: 0, suf: 'm' }, { iv: 5, suf: 'm' }, { iv: 7, suf: '7' }, { iv: 0, suf: 'm' }], extra: [{ iv: 3, suf: '' }] },
  merengue: { name: 'Merengue', group: 'Latino y Sudamérica', beats: 4, sub: 2, bpm: 120, feel: 'short', strum: 'D-DUD-DU', accents: [0, 4], drums: ['k', 'h', 'sh', 'h', 'k', 'h', 'sh', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 7, suf: '7' }], extra: [{ iv: 5, suf: '' }, { iv: 9, suf: 'm' }] },
  bolero: { name: 'Bolero', group: 'Latino y Sudamérica', beats: 4, sub: 2, bpm: 72, feel: 'ring', strum: 'P-DUP-DU', accents: [0, 4], drums: ['k', 'h', 'h', 'sh', 'k', 'h', 'h', 'h'],
    prog: [{ iv: 0, suf: 'm' }, { iv: 5, suf: 'm' }, { iv: 7, suf: '7' }, { iv: 0, suf: 'm' }], extra: [{ iv: 3, suf: '' }] },
  chacarera: { name: 'Chacarera (6/8)', group: 'Latino y Sudamérica', beats: 2, sub: 3, bpm: 66, feel: 'short', strum: 'D-UD-X', accents: [0, 5], drums: ['k', '', 'h', 'k', '', 'sh'],
    prog: [{ iv: 0, suf: 'm' }, { iv: 7, suf: '7' }, { iv: 0, suf: 'm' }, { iv: 7, suf: '7' }], extra: [{ iv: 5, suf: 'm' }, { iv: 3, suf: '' }] },
  huayno: { name: 'Huayno (2/4)', group: 'Latino y Sudamérica', beats: 2, sub: 4, bpm: 70, feel: 'short', strum: 'D--DD-D-', accents: [0, 4], drums: ['k', '', '', 'h', 'k', '', 'sh', ''],
    prog: [{ iv: 0, suf: 'm' }, { iv: 3, suf: '' }, { iv: 10, suf: '' }, { iv: 0, suf: 'm' }], extra: [{ iv: 7, suf: '' }] },
  son: { name: 'Son / Salsa (clave)', group: 'Latino y Sudamérica', beats: 4, sub: 2, bpm: 100, feel: 'short', strum: 'D--D--D-', accents: [0, 3, 6], drums: ['kh', 'h', 'h', 'sh', 'h', 'h', 'sh', 'h'],
    prog: [{ iv: 0, suf: '' }, { iv: 7, suf: '7' }], extra: [{ iv: 5, suf: '' }, { iv: 2, suf: 'm' }] },
};

const BASE_GROUPS: Record<string, string> = { pop: 'Pop, rock y balada', rock: 'Pop, rock y balada', ballad: 'Pop, rock y balada', folk: 'Pop, rock y balada', balada68: 'Pop, rock y balada', waltz: 'Pop, rock y balada', blues: 'Pop, rock y balada',
  rumba: 'Flamenco', reggae: 'Funk, reggae y groove', funky: 'Funk, reggae y groove', cumbia: 'Latino y Sudamérica', bossa: 'Jazz y bossa' };

export const GAME_STYLES: Record<string, GameStyle> = Object.fromEntries(
  Object.entries({ ...BASE_STYLES, ...EXTRA_STYLES }).map(([k, v]) => [k, { ...v, group: v.group || BASE_GROUPS[k] || 'Pop, rock y balada' }]));

const GROUP_ORDER = ['Para empezar', 'Pop, rock y balada', 'Flamenco', 'Latino y Sudamérica', 'Funk, reggae y groove', 'Jazz y bossa', 'Técnicas de mano', 'Ritmos de Aprende'];
/** Estilos agrupados como en el selector de la clásica (buildGroupedOptions). */
/** Ritmo de Aprende para practicarlo en el Mástil: su rasgueo, acentos y tempo, y una batería sencilla
 *  (bombo en el 1, caja en los acentos, charles en el resto). Los acordes los pone la «canción» del ritmo. */
export interface RhythmPractice { id: string; name: string; beats: number; sub: number; bpm: number; strum: string; accents: number[]; chords: string[] }
let pendingPractice: RhythmPractice | null = null;
export const setRhythmPractice = (p: RhythmPractice | null): void => { pendingPractice = p; };
export function takeRhythmPractice(): RhythmPractice | null { const p = pendingPractice; pendingPractice = null; return p; }
/** El ritmo de Aprende para un paso que antes era del Salto (por su id o por su patrón de Salto). */
export function rhythmForSaltoRef(ref: string): Rhythm | undefined { return RHYTHM_LIBRARY.find((r) => r.salto === ref) ?? RHYTHM_LIBRARY.find((r) => r.id === ref); }
export function practiceFromRhythm(r: Rhythm, name = r.name): RhythmPractice {
  return { id: r.id, name, beats: r.beats, sub: r.sub, bpm: r.bpm, strum: r.strum, accents: r.accents, chords: r.bars || (r.harm ? r.harm.map((h) => h[1]) : ['C']) };
}
/** Ritmo que se está practicando en cada estilo «ritmo-…» (para dibujar su patrón igual que en Ritmos). */
const PRACTICES: Record<string, RhythmPractice> = {};
export function practiceRhythm(style: string): Rhythm | null {
  const p = PRACTICES[style]; const r = p ? RHYTHM_LIBRARY.find((x) => x.id === p.id) : null;
  if (!p || !r) return null;
  return { ...r, strum: p.strum, accents: p.accents, fingers: p.strum === r.strum ? r.fingers : undefined };
}
/** El ritmo de cualquier estilo con la forma de Aprende › Ritmos, para dibujar su patrón igual que allí. */
export function styleRhythm(style: string): Rhythm | null {
  const pr = practiceRhythm(style); if (pr) return pr;
  const c = GAME_STYLES[style]; if (!c) return null;
  return { id: 'gh-' + style, cat: 'pop', name: c.name, compas: c.beats === 12 ? '12 tiempos' : `${c.beats}/4`, bpm: c.bpm, beats: c.beats, sub: c.sub,
    strum: c.strum, accents: c.accents ?? [0], desc: '', tip: '', salto: null, mastil: null };
}
export function registerRhythmStyle(p: RhythmPractice): string {
  PRACTICES['ritmo-' + p.id] = p;
  const n = p.beats * p.sub;
  const strum = p.strum.replace(/A/g, 'R').replace(/[ap]/g, 'D').replace(/u/g, 'U');
  const drums = Array.from({ length: n }, (_, i) => (i === 0 ? 'kh' : p.accents.includes(i) ? 'sh' : i % p.sub === 0 ? 'h' : ''));
  const key = 'ritmo-' + p.id;
  GAME_STYLES[key] = { name: `Ritmo: ${p.name}`, group: 'Ritmos de Aprende', beats: p.beats, sub: p.sub, bpm: p.bpm, feel: 'short',
    strum, accents: p.accents, drums, prog: [{ iv: 0, suf: '' }] };
  return key;
}

export function groupedStyles(): [string, [string, GameStyle][]][] {
  const groups: Record<string, [string, GameStyle][]> = {};
  Object.entries(GAME_STYLES).forEach(([k, v]) => { (groups[v.group || 'Otros'] ??= []).push([k, v]); });
  return Object.keys(groups).sort((a, b) => (GROUP_ORDER.indexOf(a) + 99) % 99 - (GROUP_ORDER.indexOf(b) + 99) % 99).map((g) => [g, groups[g]!]);
}

export type Difficulty = 'easy' | 'normal' | 'hard' | 'master';
export const DIFFICULTY: Record<Difficulty, { name: string; good: number; perfect: number; mult: number }> = {
  easy: { name: 'Fácil', good: 0.14, perfect: 0.07, mult: 1 },
  normal: { name: 'Normal', good: 0.10, perfect: 0.05, mult: 1.25 },
  hard: { name: 'Difícil', good: 0.08, perfect: 0.04, mult: 1.5 },
  master: { name: 'Maestro', good: 0.065, perfect: 0.032, mult: 2 },
};

export const LANE_THEMES = [
  { bg: 'bg-emerald-500', border: 'border-emerald-300', glow: 'rgba(16,185,129,0.55)' },
  { bg: 'bg-rose-500', border: 'border-rose-300', glow: 'rgba(244,63,94,0.55)' },
  { bg: 'bg-yellow-400 text-zinc-950', border: 'border-yellow-200', glow: 'rgba(250,204,21,0.55)' },
  { bg: 'bg-sky-500', border: 'border-sky-300', glow: 'rgba(14,165,233,0.55)' },
  { bg: 'bg-fuchsia-500', border: 'border-fuchsia-300', glow: 'rgba(217,70,239,0.55)' },
];

export const GAME_ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const GAME_SCALES: { value: 'song' | ScaleType; label: string }[] = [
  { value: 'song', label: '🎵 Canción' }, { value: 'pent_minor', label: 'Pent. Menor' }, { value: 'pent_major', label: 'Pent. Mayor' },
  { value: 'blues', label: 'Blues' }, { value: 'major', label: 'Mayor' },
];

export type ItemMode = 'notes' | 'chords';
export type StrumDir = 'down' | 'up' | 'mute' | 'bass' | 'rasg';
export interface PoolItem { lane: number; label: string; isChord: boolean }
export interface GameNote { k: number; t: number; lane: number; label: string; chord: string; isChord: boolean; strumDir: StrumDir | null; accent: boolean; change?: boolean; prev?: string | null; result: null | 'perfect' | 'good' | 'miss' | 'skip';
  /** Nota larga: segundos que hay que dejar sonar (mantener pulsado). */ dur?: number; held?: 'on' | 'done' | 'broken' }
const DIR_OF: Record<string, StrumDir> = { D: 'down', U: 'up', X: 'mute', P: 'bass', R: 'rasg' };
export const DIR_ICON: Record<StrumDir, string> = { down: ' ↓', up: ' ↑', mute: ' ✕', bass: ' ♩', rasg: ' ≋' };

/** Lo que el juego hace sonar: lo implementa la pantalla (Web Audio) y las pruebas (registro). */
export interface GameAudio {
  string(freq: number, duration: number, delay: number, velocity: number): void;
  drum(kind: 'snare' | 'hihat' | 'chuck', delay: number, velocity: number): void;
  kick(delay: number, velocity: number): void;
  bass(note: string, duration: number, delay: number, velocity: number): void;
}

export interface SongChords { title: string; chords: string[]; sequence: string[] }

/** Acordes de una canción para el modo «Canción» (getActiveSongChordsForGame). */
export function songChordsForGame(content: string, shift: number, transpose: (c: string, n: number) => string, title: string, fallbackKey: string): SongChords {
  const matches = [...String(content || '').matchAll(/\[([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\/[A-G][#b]?)?)\]/g)];
  const sequence = matches.map((m) => transpose(m[1]!, shift));
  const unique: string[] = [];
  sequence.forEach((ch) => { if (!unique.includes(ch)) unique.push(ch); });
  const fallback = unique.length ? unique : [transpose(fallbackKey || 'Am', shift)];
  return { title, chords: fallback.slice(0, 5), sequence: sequence.length ? sequence : fallback };
}
export const DEMO_SONG: SongChords = { title: 'Demo', chords: ['Am', 'G', 'F', 'E7'], sequence: ['Am', 'G', 'F', 'E7'] };

/** Compases que dura cada acorde; 0 = según la dificultad (2 en Fácil y Normal, 1 en Difícil y Maestro). */
export type BarsPerChord = 0 | 1 | 2 | 4;
export interface GameSettings { style: string; difficulty: Difficulty; bpm: number; barsPerChord: BarsPerChord; practice: boolean; bandGrow?: boolean; autoTempo: boolean }
export const GAME_SETTINGS_KEY = 'trasteo_gh_settings_v1';
export const MIC_LATENCY_KEY = 'trasteo_gh_mic_latency_v1';
export function readGameSettings(raw: string | null): GameSettings {
  const out: GameSettings = { style: 'rumba', difficulty: 'normal', bpm: 100, barsPerChord: 0, practice: false, autoTempo: false };
  try {
    const s = JSON.parse(raw || '{}');
    if (GAME_STYLES[s.style]) out.style = s.style;
    if (DIFFICULTY[s.difficulty as Difficulty]) out.difficulty = s.difficulty;
    if (typeof s.bpm === 'number') out.bpm = Math.max(45, Math.min(180, Math.round(s.bpm)));
    if ([0, 1, 2, 4].includes(s.barsPerChord)) out.barsPerChord = s.barsPerChord;
    out.practice = s.practice === true; out.autoTempo = s.autoTempo === true;
    if (s.bandGrow === false) out.bandGrow = false;
  } catch { /* valores por defecto */ }
  return out;
}
/** Mejores marcas por canción o ritmo: estrellas (0-3), nota y porcentaje. */
export const GAME_STARS_KEY = 'trasteo_gh_stars_v1';
export interface RoundResult { pct: number; grade: 'S' | 'A' | 'B' | 'C' | 'D'; stars: 0 | 1 | 2 | 3; failed: boolean }
export function gradeFor(pct: number, failed: boolean): RoundResult {
  const grade = pct >= 95 ? 'S' : pct >= 85 ? 'A' : pct >= 70 ? 'B' : pct >= 50 ? 'C' : 'D';
  const stars = failed ? 0 : pct >= 90 ? 3 : pct >= 75 ? 2 : pct >= 50 ? 1 : 0;
  return { pct, grade, stars, failed };
}
export function readStars(raw: string | null): Record<string, RoundResult> {
  try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}
/** Guarda la marca si mejora la anterior (más estrellas o, con las mismas, más porcentaje). Devuelve el JSON nuevo o null. */
export function mergeStars(raw: string | null, key: string, r: RoundResult): { json: string; improved: boolean; best: RoundResult } {
  const all = readStars(raw), old = all[key];
  const improved = !old || r.stars > old.stars || (r.stars === old.stars && r.pct > old.pct);
  if (improved) all[key] = r;
  return { json: JSON.stringify(all), improved, best: improved ? r : old! };
}
export function readMicLatency(raw: string | null): number { const v = Number(raw); return Number.isFinite(v) && v > 0 ? v : 0.08; }

export function strumPreview(style: GameStyle): string {
  const sym: Record<string, string> = { D: '↓', U: '↑', X: '✕', P: '♩', R: '≋', '-': '·' };
  return style.strum.split('').map((c, i) => (i > 0 && i % style.sub === 0 ? ' ' : '') + (sym[c] || '·')).join('');
}

/** Estado completo de una partida; la pantalla lo dibuja y lo hace avanzar con el reloj. */
export class MastilGame {
  style = 'rumba'; difficulty: Difficulty = 'normal'; bpm = 100; itemMode: ItemMode = 'chords'; barsPerChord: BarsPerChord = 0;
  /** Modo práctica: el tiempo se para en el primer golpe de cada acorde nuevo hasta que se toca. */
  practice = false; hold: GameNote | null = null;
  /** Tempo que sube solo: empieza 30 BPM por debajo y sube 5 cada 4 compases sin fallos, hasta tempoTarget. */
  autoTempo = false; tempoTarget = 0; cycleStartK = 0; cycleMisses = 0;
  /** Ancla del tiempo de los pasos (cambia al subir el tempo): stepTime(k) = timeOffset + (k − stepOffsetK) · stepDur. */
  stepOffsetK = 0; timeOffset = 0; lastGenChord: string | null = null;
  /** Para el resumen de puntos débiles. */
  chordStats: Record<string, { hit: number; miss: number }> = {};
  changeStats: Record<string, { n: number; miss: number; err: number }> = {};
  root = 'G'; scale: 'song' | ScaleType = 'pent_minor';
  song: SongChords = DEMO_SONG;
  pool: PoolItem[] = [];
  songSeq: string[] = [];
  running = false;
  t0 = 0; wallStart = 0; lastWall = 0; curT = 0; pausedT: number | null = null;
  genK = 0; schedK = -1; lastClickBeat = -99;
  notes: GameNote[] = [];
  score = 0; combo = 0; hits = 0; attempts = 0; bestCombo = 0;
  /** Energía del público (0-100): sube al acertar y baja al fallar; a 0 se pierde la partida (no en modo práctica). */
  energy = 60; failed = false; finished = false;
  /** Paso en el que termina la partida (-1: sin fin, en modo práctica). */
  endK = -1;
  /** Banda que se suma: 0 solo clic, 1 batería, 2 + bajo, 3 + teclado. Se mueve con la energía, con margen para bajar. */
  bandGrow = true; bandLevel = 3;
  /** false: el juego de la versión clásica (sin final, sin notas largas, sin energía y con la puntuación de antes). */
  arcade = true;
  /** Con el micrófono los fallos restan menos energía (la detección no es perfecta). */
  micOn = false;
  /** Nota larga que se está manteniendo ahora. */
  sustain: GameNote | null = null; sustainFromMic = false;
  perfect = 0; good = 0; missCount = 0; extra = 0; offsetSum = 0; offsetN = 0;
  /** Repetir un tramo: los compases from…from+bars−1 de la progresión se repiten sin fin (la partida no termina). */
  loop: { from: number; bars: number } | null = null;

  /** Multiplicador por racha: ×2 desde 10, ×3 desde 20, ×4 desde 30. */
  multiplier(): number { return this.combo >= 30 ? 4 : this.combo >= 20 ? 3 : this.combo >= 10 ? 2 : 1; }
  barDur(): number { return this.cfg().beats * this.beatDur(); }
  /** Compases de una partida: unos 70 segundos, en múltiplos de 4, entre 8 y 32. */
  roundBars(): number { return Math.max(8, Math.min(32, Math.round(70 / this.barDur() / 4) * 4)); }
  /** Compás «para dejar sonar»: un golpe largo en el 1 y el resto del compás sin notas (cada 8 compases y el último). */
  isSustainBar(bar: number): boolean {
    if (!this.arcade || this.itemMode !== 'chords' || this.practice || bar < 1) return false;
    return bar % 8 === 7 || (this.endK >= 0 && bar === this.endK / this.barSteps() - 1);
  }
  private bandTarget(): number {
    if (!this.arcade || !this.bandGrow || this.practice) return 3;
    const up = [0, 45, 65, 80], e = this.energy;
    let lv = this.bandLevel;
    while (lv < 3 && e >= up[lv + 1]!) lv++;
    while (lv > 0 && e < up[lv]! - 12) lv--;
    // La racha también enciende la banda: batería con 4 seguidas, bajo con 10 y teclado con 20.
    const byStreak = this.combo >= 20 ? 3 : this.combo >= 10 ? 2 : this.combo >= 4 ? 1 : 0;
    return Math.max(lv, byStreak);
  }
  /** Lo que resta un fallo: según cuántas notas caen por segundo, para que fallarlo todo vacíe la barra en unos 8 s. */
  missPenalty(): number { return Math.max(1.5, Math.min(8, 10 * this.stepDur())); }
  private addEnergy(d: number): void {
    const scale = d < 0 ? (this.difficulty === 'easy' ? 0.5 : 1) * (this.micOn ? 0.6 : 1) : 1;
    this.energy = Math.max(0, Math.min(100, this.energy + d * scale));
  }
  /** Resultado de la partida. */
  result(): RoundResult { return gradeFor(this.attempts ? Math.round((this.hits / this.attempts) * 100) : 0, this.failed); }

  constructor(private audio: GameAudio, private clock: () => number = () => performance.now()) {}

  cfg(): GameStyle { return GAME_STYLES[this.style] || GAME_STYLES.rumba!; }
  stepDur(): number { return 60 / this.bpm / (this.cfg().sub || 2); }
  beatDur(): number { return 60 / this.bpm; }
  barSteps(): number { const c = this.cfg(); return c.beats * c.sub; }
  stepTime(k: number): number { return this.timeOffset + (k - this.stepOffsetK) * this.stepDur(); }
  stepAt(t: number): number { return this.stepOffsetK + Math.floor((t - this.timeOffset) / this.stepDur() + 1e-9); }
  /** Compases que dura cada acorde. */
  chordBars(): 1 | 2 | 4 { return this.barsPerChord || (this.difficulty === 'easy' || this.difficulty === 'normal' ? 2 : 1); }
  /** Con cambios cada 2 o 4 compases, los palos flamencos van con un acorde por tramo en vez de su armonía completa
   *  dentro del compás; «cada compás» es el juego de siempre. */
  simpleHarmony(): boolean { return this.chordBars() > 1; }
  /** Próximo cambio de acorde desde el instante t: el acorde y cuántos segundos faltan (null si no hay en dos compases). */
  nextChange(t: number): { chord: string; inSec: number } | null {
    const k0 = Math.max(0, this.stepAt(t)), cur = this.chordForStep(k0);
    for (let k = k0 + 1; k <= k0 + this.barSteps() * 2; k++) { const ch = this.chordForStep(k); if (ch !== cur) return { chord: ch, inSec: this.stepTime(k) - t }; }
    return null;
  }
  now(): number { return this.t0 + (this.clock() - this.wallStart) / 1000; }
  windows(): { good: number; perfect: number } {
    const d = DIFFICULTY[this.difficulty] || DIFFICULTY.normal;
    const cap = this.stepDur() * 0.45;
    return { good: Math.min(d.good + 0.01, cap), perfect: Math.min(d.perfect + 0.005, cap * 0.55) };
  }

  /** rebuildGamePool */
  rebuildPool(): void {
    const isSong = this.scale === 'song';
    if (isSong) {
      this.songSeq = this.song.sequence;
      const laneLabels = [...this.song.chords];
      while (laneLabels.length < 5) laneLabels.push(laneLabels[laneLabels.length % this.song.chords.length] || 'C');
      this.pool = laneLabels.slice(0, 5).map((ch, idx) => ({ lane: idx, label: this.itemMode === 'notes' ? parseChordSymbol(ch).root : ch, isChord: this.itemMode === 'chords' }));
      return;
    }
    this.songSeq = [];
    const rootIdx = Math.max(0, SHARP_NOTES.indexOf(normalizeRoot(this.root) as (typeof SHARP_NOTES)[number]));
    const intervals = SCALE_INTERVALS[this.scale as ScaleType] || SCALE_INTERVALS.pent_minor;
    const scaleNotes: string[] = intervals.slice(0, 5).map((iv) => SHARP_NOTES[(rootIdx + iv) % 12]!);
    while (scaleNotes.length < 5) scaleNotes.push(SHARP_NOTES[(rootIdx + scaleNotes.length * 2) % 12]!);
    if (this.itemMode === 'chords') {
      const cfg = this.cfg();
      const labels: string[] = [];
      const suf0 = cfg.prog[0]?.suf || '';
      const flats = keyUsesFlats(SHARP_NOTES[rootIdx]!, suf0.startsWith('m') && !suf0.startsWith('maj'));
      cfg.prog.concat(cfg.extra || []).forEach((item) => {
        const lbl = spellPc(rootIdx + item.iv, flats) + item.suf;
        if (!labels.includes(lbl) && labels.length < 5) labels.push(lbl);
      });
      this.pool = labels.map((lbl, idx) => ({ lane: idx, label: lbl, isChord: true }));
    } else {
      this.pool = scaleNotes.map((n, idx) => ({ lane: idx, label: n, isChord: false }));
    }
  }

  /** ghChordForStep: acorde del paso k (estilo, o la canción si está elegida). */
  /** Compases de una vuelta completa de la progresión (para la barra de progreso y para elegir el tramo). */
  cycleBars(): number {
    const c = this.cfg();
    if (this.scale === 'song' && this.songSeq.length) return this.songSeq.length * this.chordBars();
    if (c.harm && this.simpleHarmony()) return c.harm.map((h) => h[1]).filter((x, i, a) => i === 0 || x.iv !== a[i - 1]!.iv || x.suf !== a[i - 1]!.suf).length * this.chordBars();
    if (c.harm) return 4;
    return Math.max(1, c.prog.length) * this.chordBars();
  }
  /** Compás de la progresión que suena en el paso k (con el tramo repetido, si lo hay). */
  progBar(k: number): number {
    const bar = Math.floor(Math.max(0, k) / this.barSteps());
    if (!this.loop) return bar;
    const cyc = this.cycleBars(), bars = Math.max(1, Math.min(this.loop.bars, cyc)), from = Math.min(this.loop.from, cyc - bars);
    return from + (bar % bars);
  }
  chordForStep(k: number): string {
    const bar = this.progBar(k);
    const ci = Math.floor(bar / this.chordBars()); // acorde n.º ci: dura chordBars() compases
    if (this.scale === 'song' && this.songSeq.length) return this.songSeq[ci % this.songSeq.length]!;
    const rootIdx = Math.max(0, SHARP_NOTES.indexOf(normalizeRoot(this.root || 'G') as (typeof SHARP_NOTES)[number]));
    const c = this.cfg();
    if (c.harm && this.simpleHarmony()) {
      const steps = c.harm.map((h) => h[1]).filter((x, i, a) => i === 0 || x.iv !== a[i - 1]!.iv || x.suf !== a[i - 1]!.suf);
      const it = steps[ci % steps.length]!;
      return SHARP_NOTES[(rootIdx + it.iv) % 12] + it.suf;
    }
    if (c.harm) {
      const s = k % this.barSteps();
      const hh = c.harm.filter((x) => x[0] <= s).pop() || c.harm[0]!;
      return SHARP_NOTES[(rootIdx + hh[1].iv) % 12] + hh[1].suf;
    }
    const it = c.prog[ci % c.prog.length]!;
    return SHARP_NOTES[(rootIdx + it.iv) % 12] + it.suf;
  }

  /** ghStepPlayable: ¿se juega este paso en la dificultad actual? */
  stepPlayable(stepInBar: number): boolean {
    const c = this.cfg();
    const ch = c.strum[stepInBar % c.strum.length];
    if (!ch || ch === '-') return false;
    if (this.difficulty === 'easy') {
      const beatStart = stepInBar - (stepInBar % c.sub);
      for (let s = beatStart; s < stepInBar; s++) if (c.strum[s] && c.strum[s] !== '-') return false;
      return true;
    }
    if (this.difficulty === 'normal' && c.sub === 4 && stepInBar % 2 === 1) return false;
    return true;
  }

  laneForChord(chord: string, k: number): number {
    if (this.itemMode === 'notes') {
      const tones = getChordNotes(chord);
      const want = tones[Math.floor(k / Math.max(1, this.cfg().sub)) % tones.length];
      const idx = this.pool.findIndex((p) => p.label === want);
      if (idx !== -1) return idx;
      const rootIdx = this.pool.findIndex((p) => p.label === parseChordSymbol(chord).root);
      return rootIdx !== -1 ? rootIdx : (k % Math.max(1, this.pool.length));
    }
    const exact = this.pool.findIndex((p) => p.label === chord);
    if (exact !== -1) return exact;
    const sameRoot = this.pool.findIndex((p) => parseChordSymbol(p.label).root === parseChordSymbol(chord).root);
    return sameRoot !== -1 ? sameRoot : (Math.floor(k / this.barSteps()) % Math.max(1, this.pool.length));
  }

  ensureNotes(untilT: number): void {
    const c = this.cfg();
    const stepDur = this.stepDur();
    const barSteps = this.barSteps();
    void stepDur;
    while (this.stepTime(this.genK) < untilT) {
      const k = this.genK;
      if (this.endK >= 0 && k >= this.endK) break;
      this.genK++;
      const s = k % barSteps;
      const sus = this.isSustainBar(Math.floor(k / barSteps));
      if (sus ? s !== 0 : !this.stepPlayable(s)) continue;
      const chord = this.chordForStep(k);
      const lane = this.laneForChord(chord, k);
      const item = this.pool[lane] || { label: chord, isChord: true };
      const noteChord = this.itemMode === 'chords' ? item.label : chord;
      const prev = this.lastGenChord;
      this.lastGenChord = noteChord;
      this.notes.push({
        k, t: this.stepTime(k), lane, label: item.label, change: noteChord !== prev, prev,
        chord: noteChord,
        isChord: this.itemMode === 'chords',
        strumDir: this.itemMode === 'chords' ? (DIR_OF[c.strum[s % c.strum.length]!] ?? null) : null,
        accent: sus || (c.accents || [0]).includes(s % c.strum.length),
        result: null,
        ...(sus ? { dur: this.barDur() * 0.75 } : {}),
      });
      if (sus) this.notes[this.notes.length - 1]!.strumDir = 'down';
    }
  }

  /** ghPlayStrum: sonido de la guitarra del juego según dirección y estilo. */
  playStrum(chord: string, dir: StrumDir, accent = false, delay = 0): void {
    const c = this.cfg();
    const notes = getChordNotes(chord);
    const root = notes[0] || 'C';
    const ring = c.feel === 'ring';
    const dur = ring ? Math.min(1.6, this.beatDur() * 1.5) : Math.min(0.32, this.stepDur() * 1.1);
    const vel = accent ? 0.13 : 0.1;
    const a = this.audio;
    if (dir === 'mute') {
      a.drum('chuck', delay, accent ? 0.16 : 0.12);
      [root, notes[1] || root, notes[2] || root].forEach((n, i) => a.string(noteToFreq(n, 3), 0.05, delay + i * 0.006, 0.035));
      return;
    }
    if (dir === 'rasg') {
      [0, 0.03, 0.06].forEach((d, n) => this.playStrum(chord, 'down', accent && n === 0, delay + d));
      return;
    }
    if (dir === 'bass') {
      const bassNote = (Math.floor(this.curT / this.beatDur()) % 2 === 0) ? root : (notes[2] || root);
      a.string(noteToFreq(bassNote, 2), ring ? 0.9 : 0.4, delay, 0.15);
      return;
    }
    const voicing = [noteToFreq(root, 2) * 2, noteToFreq(notes[2] || root, 3), noteToFreq(root, 4) > 0 ? noteToFreq(root, 3) * 2 : 0, noteToFreq(notes[1] || root, 4), noteToFreq(notes[2] || root, 4)];
    if (notes[3]) voicing.splice(3, 0, noteToFreq(notes[3], 3) * (noteToFreq(notes[3], 3) < voicing[2]! ? 2 : 1));
    const strings = voicing.filter(Boolean);
    const spread = ring ? 0.018 : 0.008;
    if (dir === 'up') strings.slice(-4).reverse().forEach((f, i) => a.string(f, dur * 0.8, delay + i * spread, vel * 0.75));
    else strings.forEach((f, i) => a.string(f, dur, delay + i * spread, vel * (i === 0 ? 1 : 0.85)));
  }

  /** ghScheduleBacking: batería y bajo programados un poco por delante del tiempo t. */
  scheduleBacking(t: number): void {
    const c = this.cfg();
    const stepDur = this.stepDur();
    const barSteps = this.barSteps();
    const a = this.audio;
    while (this.stepTime(this.schedK + 1) < t + 0.12) {
      const k = ++this.schedK;
      if (k < 0) continue;
      const delay = Math.max(0, this.stepTime(k) - t);
      const s = k % barSteps;
      const dr = c.drums[s % c.drums.length] || '';
      const lv = this.bandLevel;
      if (lv === 0) { if (s % c.sub === 0) a.drum('hihat', delay, s === 0 ? 0.08 : 0.05); } // solo el clic
      else {
        if (dr.includes('k')) a.kick(delay, 0.16);
        if (dr.includes('s')) a.drum('snare', delay, 0.12);
        if (dr.includes('c')) a.drum('chuck', delay, 0.14);
        if (dr.includes('h')) a.drum('hihat', delay, 0.05);
      }
      const notes = getChordNotes(this.chordForStep(k));
      if (lv >= 2) {
        if (s === 0) a.bass(notes[0] || 'C', stepDur * c.sub * 1.6, delay, 0.14);
        else if (c.beats >= 4 && s === barSteps / 2) a.bass(notes[2] || notes[0] || 'C', stepDur * c.sub * 1.4, delay, 0.11);
      }
      if (lv >= 3 && this.arcade && this.bandGrow && s === 0) { // teclado suave: el acorde entero, largo y flojo
        const len = Math.min(2.4, this.barDur() * 0.9);
        notes.slice(0, 3).forEach((n, i) => a.string(noteToFreq(n, i === 0 ? 3 : 4), len, delay + i * 0.004, 0.028));
      }
    }
  }

  /** ghHitAt: golpe en un carril (pantalla/teclado) o decisión del micrófono, en el instante t del juego.
   *  Devuelve lo que hay que mostrar (o null si no cuenta). */
  hitAt(lane: number, t: number, fromMic = false): { lane: number; ok: boolean; text: string } | null {
    const item = lane >= 0 ? this.pool[lane] : null;
    const a = this.audio;
    if (!this.running) {
      if (item) {
        if (item.isChord) this.playStrum(item.label, 'down');
        else a.string(noteToFreq(item.label, 4), 0.45, 0, 0.13);
      }
      return null;
    }
    if (t < -this.stepDur()) return null; // cuenta atrás
    const win = this.windows();
    const d = DIFFICULTY[this.difficulty] || DIFFICULTY.normal;
    let best: GameNote | null = null, bestErr = Infinity, other: GameNote | null = null;
    if (this.hold && !this.hold.result && lane === this.hold.lane) { best = this.hold; bestErr = 0; } // práctica: el acorde que se espera, sin prisa
    else this.notes.forEach((n) => {
      if (n.result) return;
      const e = t - n.t;
      if (Math.abs(e) > win.good) return;
      if (n.lane === lane) { if (Math.abs(e) < Math.abs(bestErr)) { best = n; bestErr = e; } }
      else if (!other || Math.abs(e) < Math.abs(t - (other as GameNote).t)) other = n;
    });
    this.attempts++;
    let out: { lane: number; ok: boolean; text: string };
    const b = best as GameNote | null, o = other as GameNote | null;
    // Micrófono: un golpe que no cae en ninguna nota no cuenta (un abanico o un rasgueo da varios ataques seguidos,
    // y el acompañamiento también entra por el micro). Tampoco un «otro acorde» justo después de acertar ese carril.
    if (fromMic && !b && (!o || this.notes.some((n) => (n.result === 'perfect' || n.result === 'good') && Math.abs(t - n.t) < win.good + 0.3))) { this.attempts--; return null; }
    if (b) {
      const perfect = Math.abs(bestErr) <= win.perfect;
      b.result = perfect ? 'perfect' : 'good';
      if (!fromMic) {
        if (b.isChord) this.playStrum(b.chord, b.strumDir || 'down', b.accent);
        else a.string(noteToFreq(b.label, 4), 0.45, 0, 0.13);
      }
      if (perfect) this.perfect++; else this.good++;
      this.hits++;
      this.noteStat(b, false, Math.abs(bestErr));
      if (b === this.hold) this.hold = null;
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      this.offsetSum += bestErr; this.offsetN++;
      this.score += this.arcade ? Math.round((perfect ? 100 : 60) * this.multiplier() * d.mult) : Math.round(((perfect ? 100 : 60) + Math.min(150, this.combo * 10)) * d.mult);
      this.addEnergy(Math.max(1.5, this.missPenalty() * (perfect ? 0.6 : 0.45)));
      if (b.dur) { b.held = 'on'; this.sustain = b; this.sustainFromMic = fromMic; }
      const dirIcon = b.strumDir ? DIR_ICON[b.strumDir] : '';
      out = { lane, ok: true, text: `${perfect ? 'PERFECTO' : (bestErr < 0 ? 'PRONTO' : 'TARDE')}${dirIcon}` };
    } else if (o) {
      if (!this.hold) this.noteStat(o, true, 0);
      if (item && !fromMic) { if (item.isChord) this.playStrum(item.label, o.strumDir || 'down'); else a.string(noteToFreq(item.label, 4), 0.3, 0, 0.1); }
      this.combo = 0;
      this.addEnergy(-this.missPenalty());
      this.score = Math.max(0, this.score - 20);
      out = { lane, ok: false, text: this.itemMode === 'chords' ? 'OTRO ACORDE' : 'OTRA NOTA' };
    } else {
      if (!fromMic) a.drum('chuck', 0, 0.08);
      this.extra++;
      this.addEnergy(-this.missPenalty() * 0.6);
      this.combo = 0;
      this.score = Math.max(0, this.score - 25);
      out = { lane, ok: false, text: 'FUERA DE RITMO' };
    }
    return out;
  }

  /** Se suelta un carril: si había una nota larga en él y aún no había terminado, se corta. */
  releaseLane(lane: number): { lane: number; text: string } | null {
    const n = this.sustain;
    if (!n || this.sustainFromMic || n.lane !== lane || !this.running) return null;
    if (this.now() >= n.t + n.dur! - 0.15) return null; // casi al final: cuenta entera en el siguiente fotograma
    n.held = 'broken'; this.sustain = null;
    return { lane, text: 'SOLTASTE' };
  }

  /** Un fotograma (stepGuitarHeroFrame sin el dibujo). micGrace: margen extra antes de dar por fallada una nota. */
  frame(micGrace = 0): { missed: number; tempoUp: number | null; sustained: number | null; ended: null | 'done' | 'fail' } {
    const wall = this.clock();
    if (this.lastWall && wall - this.lastWall > 300) this.wallStart += (wall - this.lastWall) - 16; // pestaña en segundo plano
    this.lastWall = wall;
    if (this.hold) this.wallStart = wall - (this.hold.t - this.t0) * 1000; // práctica: el tiempo espera al acorde
    let t = this.now();
    this.curT = t;
    const win = this.windows();
    const beatNo = Math.floor(t / this.beatDur() + 1e-6);
    if (beatNo < 0 && beatNo > this.lastClickBeat) {
      this.lastClickBeat = beatNo;
      this.audio.string(beatNo === -Math.min(4, this.cfg().beats) ? 1760 : 1320, 0.03, 0, 0.06);
    }
    this.scheduleBacking(t);
    this.ensureNotes(t + 4);
    if (this.practice && !this.hold && t >= 0 && this.itemMode === 'chords') {
      const h = this.notes.find((n) => !n.result && n.change && n.t <= t);
      if (h) { this.hold = h; this.wallStart = wall - (h.t - this.t0) * 1000; t = h.t; this.curT = t; }
    }
    let missed = 0;
    this.notes.forEach((n) => {
      if (!n.result && n !== this.hold && n.t + win.good + micGrace < t) {
        n.result = 'miss';
        this.missCount++;
        this.attempts++;
        this.combo = 0;
        this.cycleMisses++;
        this.noteStat(n, true, 0);
        if (n.t > this.barDur() * 2) this.addEnergy(-this.missPenalty()); // los dos primeros compases no restan
        missed++;
      }
    });
    let sustained: number | null = null;
    const sn = this.sustain;
    if (sn && t >= sn.t + sn.dur!) {
      sn.held = 'done'; this.sustain = null; sustained = sn.lane;
      this.score += Math.round(120 * this.multiplier() * (DIFFICULTY[this.difficulty] || DIFFICULTY.normal).mult);
      this.addEnergy(this.missPenalty());
    }
    this.bandLevel = this.bandTarget();
    let ended: null | 'done' | 'fail' = null;
    if (this.arcade && !this.practice && this.energy <= 0 && t >= 0) { this.failed = true; ended = 'fail'; }
    else if (this.endK >= 0 && !this.sustain && t > this.stepTime(this.endK) + 0.4) { this.finished = true; ended = 'done'; }
    if (ended) this.running = false;
    this.notes = this.notes.filter((n) => n.t > t - 0.6 || n === this.hold);
    const tempoUp = this.autoTempoStep(t);
    return { missed, tempoUp, sustained, ended };
  }

  /** toggleGuitarHeroLoop (arrancar o reanudar). */
  start(): void {
    if (!this.pool.length) this.rebuildPool();
    if (this.pausedT !== null) {
      const resumeAt = this.pausedT - Math.min(4, this.cfg().beats) * this.beatDur();
      this.notes.forEach((n) => { if (!n.result && n.t < this.pausedT!) n.result = 'skip'; });
      this.t0 = resumeAt;
      this.schedK = this.stepAt(this.pausedT);
      this.pausedT = null;
      this.hold = null;
    } else {
      this.notes = [];
      this.genK = 0;
      this.schedK = -1;
      this.stepOffsetK = 0; this.timeOffset = 0; this.lastGenChord = null; this.hold = null;
      this.cycleStartK = 0; this.cycleMisses = 0;
      this.energy = 60; this.failed = false; this.finished = false; this.sustain = null;
      this.endK = this.practice || this.loop || !this.arcade ? -1 : this.roundBars() * this.barSteps();
      this.bandLevel = this.arcade && this.bandGrow && !this.practice ? 1 : 3;
      if (this.autoTempo) { if (!this.tempoTarget) this.tempoTarget = this.bpm; this.bpm = Math.max(45, this.tempoTarget - 30); }
      this.t0 = -Math.min(4, this.cfg().beats) * this.beatDur();
    }
    this.lastClickBeat = -99;
    this.wallStart = this.clock();
    this.lastWall = 0;
    this.curT = this.t0;
    this.running = true;
  }

  pause(): void { this.pausedT = this.now(); this.running = false; }
  stop(): void { this.running = false; }

  reset(): void {
    this.running = false;
    this.pausedT = null;
    this.score = 0; this.combo = 0; this.hits = 0; this.attempts = 0;
    this.perfect = 0; this.good = 0; this.missCount = 0; this.extra = 0; this.offsetSum = 0; this.offsetN = 0;
    this.bestCombo = 0;
    this.energy = 60; this.failed = false; this.finished = false; this.endK = -1; this.sustain = null;
    this.notes = []; this.genK = 0; this.schedK = -1; this.curT = 0;
    this.hold = null; this.stepOffsetK = 0; this.timeOffset = 0; this.lastGenChord = null;
    if (this.tempoTarget) { this.bpm = this.tempoTarget; this.tempoTarget = 0; }
    this.chordStats = {}; this.changeStats = {};
  }

  /** Apunta un acierto o fallo de la nota para el resumen (por acorde y por cambio de acorde). */
  private noteStat(n: GameNote, miss: boolean, err: number): void {
    if (this.itemMode !== 'chords') return;
    const c = (this.chordStats[n.chord] ??= { hit: 0, miss: 0 });
    if (miss) c.miss++; else c.hit++;
    if (n.change && n.prev && n.prev !== n.chord) {
      const ch = (this.changeStats[`${n.prev}→${n.chord}`] ??= { n: 0, miss: 0, err: 0 });
      ch.n++; if (miss) ch.miss++; else ch.err += err;
    }
  }

  /** Tempo que sube solo: al cerrar cada tramo de 4 compases sin fallos, +5 BPM (hasta tempoTarget). Devuelve el tempo nuevo. */
  private autoTempoStep(t: number): number | null {
    if (!this.autoTempo || !this.tempoTarget || t < 0) return null;
    const cyc = this.barSteps() * 4, kc = this.cycleStartK + cyc;
    if (this.stepAt(t) < kc) return null;
    let up: number | null = null;
    if (this.cycleMisses === 0 && this.bpm < this.tempoTarget) {
      this.timeOffset = this.stepTime(kc); this.stepOffsetK = kc;
      this.bpm = Math.min(this.tempoTarget, this.bpm + 5);
      this.notes = this.notes.filter((n) => n.k < kc || n === this.hold);
      const lastKept = this.notes.filter((n) => n.k < kc).pop();
      this.lastGenChord = lastKept ? lastKept.chord : this.lastGenChord;
      this.genK = kc; this.schedK = Math.min(this.schedK, kc - 1);
      up = this.bpm;
    }
    this.cycleStartK = kc; this.cycleMisses = 0;
    return up;
  }

  /** Resumen: el acorde que más se falla y el cambio de acorde más difícil (null si no hay datos suficientes). */
  weakSpots(): { chord: { name: string; missRate: number } | null; change: { from: string; to: string; missRate: number; avgMs: number } | null } {
    const chords = Object.entries(this.chordStats).map(([name, v]) => ({ name, n: v.hit + v.miss, missRate: v.miss / Math.max(1, v.hit + v.miss) }))
      .filter((x) => x.n >= 3 && x.missRate >= 0.2).sort((a, b) => b.missRate - a.missRate);
    const changes = Object.entries(this.changeStats).map(([k, v]) => { const [from, to] = k.split('→') as [string, string]; const hits = v.n - v.miss; return { from, to, n: v.n, missRate: v.miss / Math.max(1, v.n), avgMs: hits ? Math.round(v.err / hits * 1000) : 0 }; })
      .filter((x) => x.n >= 2 && (x.missRate >= 0.25 || x.avgMs >= 60)).sort((a, b) => b.missRate - a.missRate || b.avgMs - a.avgMs);
    const c = chords[0], ch = changes[0];
    return { chord: c ? { name: c.name, missRate: c.missRate } : null, change: ch ? { from: ch.from, to: ch.to, missRate: ch.missRate, avgMs: ch.avgMs } : null };
  }

  /** Texto de precisión del marcador (updateGuitarHeroHUD). */
  accuracyText(ready: string): string {
    let txt = this.attempts > 0 ? `${Math.round((this.hits / this.attempts) * 100)}%` : ready;
    if (this.offsetN >= 6) {
      const avg = Math.round((this.offsetSum / this.offsetN) * 1000);
      if (avg <= -15) txt += ' · pronto'; else if (avg >= 15) txt += ' · tarde';
    }
    return txt;
  }

  /** setGameRhythmStyle: el estilo trae su tempo y, si su nombre la lleva, su tónica. */
  setStyle(style: string): void {
    this.style = GAME_STYLES[style] ? style : 'rumba';
    this.bpm = this.cfg().bpm || 96;
    const c = this.cfg();
    const keyInName = c.defaultRoot ? [null, c.defaultRoot] : String(c.name || '').match(/\(([A-G][#b]?)(m?)[^)]*–/);
    if (keyInName && GAME_ROOTS.includes(normalizeRoot(keyInName[1]))) this.root = normalizeRoot(keyInName[1]);
  }
}
