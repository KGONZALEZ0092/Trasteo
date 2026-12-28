// Lógica de «Aprende»: traslado fiel de index.html (applyLessonLanguage, markLessonDone, lessonFretboardSvg,
// lessonPlayPos/Interval/Scale/ChordName/Progression, el camino (pathIsDone, pathRecord, pathNodeUnlocked,
// pathNextNodes, setPathLevel), el entrenador de oído (earNew, earPlay, earAnswer, earLabel, earSave, earBest),
// bumpPracticeHistory y los logros (ACHIEVEMENTS, checkAchievements). Sin pantalla, para poder probarla.
import { getChordNotes } from '../../music/chords';
import { formatChordDisplay, normalizeRoot, SHARP_NOTES, type NotationSystem } from '../../music/notes';
import { getChordVoicings, GTR_OPEN_MIDI, voicingFreqs } from '../../music/voicings';
import { localDayKey, type LocalStore } from '../../data/localStore';
import { EAR_CHORDS, EAR_INTERVALS, EAR_LEVELS, LEARN_PATH, LESSONS, LESSONS_EN, type EarMode, type Lesson, type LessonEn, type LessonBoard, type PathNodeDef } from './learnData';

export * from './learnData';

const PC = (n: string): number => (SHARP_NOTES as readonly string[]).indexOf(normalizeRoot(n));
type Scores = Record<string, unknown>;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});

// ---------- Idioma de las lecciones (applyLessonLanguage): en español el original; en otro idioma, el inglés ----------
// Textos de las lecciones en fr, de, it, pt, ja, ko, zh y ar: un JSON por idioma que se descarga
// solo al abrir Teoría en ese idioma. Mientras llega (o si falta una lección), se usa el inglés.
const LESSON_FILES = import.meta.glob<{ default: Record<string, LessonEn> }>('./lessons/*.json');
export async function loadLessonTexts(lang: string): Promise<Record<string, LessonEn> | null> {
  const f = LESSON_FILES[`./lessons/${lang}.json`];
  return f ? (await f()).default : null;
}

export function lessonsFor(lang: string, texts?: Record<string, LessonEn> | null): Lesson[] {
  const useEn = !!lang && lang !== 'es';
  return LESSONS.map((es) => {
    const en = useEn ? (texts && texts[es.id]) || LESSONS_EN[es.id] : undefined;
    const L: Lesson = { ...es, title: en ? en.title : es.title, body: en ? en.body.slice() : es.body.slice(),
      quiz: { ...es.quiz, q: en ? en.quiz.q : es.quiz.q, options: en ? en.quiz.options.slice() : es.quiz.options.slice(), explain: en ? en.quiz.explain : es.quiz.explain },
      mic: { ...es.mic, label: en ? en.mic : es.mic.label } };
    if (es.listen) L.listen = es.listen.map((x, j) => ({ ...x, label: en && en.listen ? en.listen[j]! : x.label }));
    if (es.techniques) L.techniques = es.techniques.map((x, j) => ({ ...x, label: en && en.techniques ? en.techniques[j]! : x.label }));
    if (es.listenChords) L.listenChords = es.listenChords.map((x, j) => ({ ...x, label: en && en.listenChords ? en.listenChords[j]! : x.label }));
    return L;
  });
}

// ---------- Progreso de las lecciones (myScores.lessons) ----------
export const lessonsProgress = (scores: Scores): Record<string, unknown> => obj(scores.lessons);

/** markLessonDone: guarda la lección como hecha. Devuelve el aviso si es la primera vez (o null). */
export function markLessonDone(store: LocalStore, id: string, how: 'quiz' | 'mic', now = new Date()): string | null {
  const scores = store.readScores();
  const p = { ...lessonsProgress(scores) };
  const first = !p[id];
  p[id] = p[id] || { at: now.toISOString(), how };
  store.writeScores({ ...scores, lessons: p });
  if (!first) return null;
  const done = LESSONS.filter((l) => p[l.id]).length;
  return done === LESSONS.length ? '🎓 ¡Has completado todas las lecciones!' : `✅ Lección completada (${done}/${LESSONS.length})`;
}

// ---------- Mástil de las lecciones (mismo SVG que la app actual) ----------
export interface BoardOpts { leftHanded: boolean; notation: NotationSystem; accent(shade: number): string }
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const noteNameFromPc = (pc: number, notation: NotationSystem): string => formatChordDisplay(SHARP_NOTES[((pc % 12) + 12) % 12]!, notation);

/** lessonFretboardSvg: cuerda 1 arriba, como una tablatura. Las casillas llevan data-s/data-f para tocarlas. */
export function lessonFretboardSvg(b: LessonBoard, o: BoardOpts): string {
  const leftHanded = o.leftHanded, acHex = o.accent;
  const from = b.from || 0, to = b.to || 12;
  const nF = to - from + 1;
  const W = 560, H = 150, padL = from === 0 ? 30 : 22, padR = 10, padT = 14, padB = 22;
  const fw = (W - padL - padR) / nF;
  const sh = (H - padT - padB) / 5;
  const X = (fret: number) => { const x = padL + (fret - from + 0.5) * fw; return leftHanded ? W - x : x; };
  const lineX = (i: number) => { const x = padL + i * fw; return leftHanded ? W - x : x; };
  const Y = (s: number) => padT + (5 - s) * sh;
  const roleColor: Record<string, string> = { R: acHex(600), '3': '#0284C7', '5': '#059669', '7': '#9333EA' };
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none" role="img" aria-label="Mástil de guitarra">`;
  svg += `<rect x="${Math.min(lineX(0), lineX(nF))}" y="${padT - 4}" width="${Math.abs(lineX(nF) - lineX(0))}" height="${sh * 5 + 8}" rx="6" fill="#2A1A10"/>`;
  [3, 5, 7, 9, 15, 17].forEach((m) => { if (m >= from && m <= to) svg += `<circle cx="${X(m)}" cy="${padT + sh * 2.5}" r="4" fill="rgba(255,255,255,0.18)"/>`; });
  if (12 >= from && 12 <= to) { svg += `<circle cx="${X(12)}" cy="${padT + sh * 1.5}" r="4" fill="rgba(255,255,255,0.18)"/><circle cx="${X(12)}" cy="${padT + sh * 3.5}" r="4" fill="rgba(255,255,255,0.18)"/>`; }
  for (let i = 0; i <= nF; i++) {
    const isNut = from === 0 && i === 1;
    svg += `<line x1="${lineX(i)}" y1="${padT - 4}" x2="${lineX(i)}" y2="${padT + sh * 5 + 4}" stroke="${isNut ? '#F5F5F4' : '#A8A29E'}" stroke-width="${isNut ? 4 : 1.2}"/>`;
  }
  for (let s = 0; s < 6; s++) svg += `<line x1="${lineX(0)}" y1="${Y(s)}" x2="${lineX(nF)}" y2="${Y(s)}" stroke="#E7E5E4" stroke-width="${1 + (5 - s) * 0.0 + (s < 3 ? 0.6 : 0)}"/>`;
  for (let f = from; f <= to; f++) svg += `<text x="${X(f)}" y="${H - 6}" text-anchor="middle" font-size="10" font-weight="700" fill="#78716C">${f}</text>`;
  if (b.capoAt) svg += `<rect x="${lineX(b.capoAt - from + 1) - 5}" y="${padT - 8}" width="10" height="${sh * 5 + 16}" rx="4" fill="${acHex(500)}" opacity="0.85"/>`;
  for (let s = 0; s < 6; s++) for (let f = from; f <= to; f++) {
    svg += `<rect x="${X(f) - fw / 2}" y="${Y(s) - sh / 2}" width="${fw}" height="${sh}" fill="transparent" style="cursor:pointer" data-s="${s}" data-f="${f}"/>`;
  }
  let marks: { s: number; f: number; pc: number; role: string }[] = [];
  if (b.custom) marks = b.custom.map((m) => ({ ...m, pc: (GTR_OPEN_MIDI[m.s]! + m.f) % 12 }));
  else if (b.marksOpen) marks = [0, 1, 2, 3, 4, 5].map((s) => ({ s, f: 0, pc: GTR_OPEN_MIDI[s]! % 12, role: 'R' }));
  else if (b.pcs) {
    const strings = b.strings || [0, 1, 2, 3, 4, 5];
    strings.forEach((s) => { for (let f = from; f <= to; f++) {
      if (b.onlyFrets && (f < b.onlyFrets[0]! || f > b.onlyFrets[1]!)) continue;
      const pc = (GTR_OPEN_MIDI[s]! + f) % 12;
      if (b.pcs!.includes(pc)) marks.push({ s, f, pc, role: b.root != null && pc === b.root ? 'R' : '' });
    } });
  }
  marks.forEach((m) => {
    const fill = roleColor[m.role] || '#F5F5F4';
    const txt = m.role ? '#FFFFFF' : '#1C1917';
    svg += `<g style="cursor:pointer" data-s="${m.s}" data-f="${m.f}"><circle cx="${X(m.f)}" cy="${Y(m.s)}" r="${Math.min(11, sh * 0.42)}" fill="${fill}" stroke="rgba(0,0,0,0.25)"/>
                    <text x="${X(m.f)}" y="${Y(m.s) + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="${txt}">${escapeHtml(noteNameFromPc(m.pc, o.notation))}</text></g>`;
  });
  return svg + '</svg>';
}
/** Leyenda del mástil: ¿hay terceras y quintas marcadas? */
export const boardRoles = (b: LessonBoard) => ({ third: /"role":"3"/.test(JSON.stringify(b)), fifth: /"role":"5"/.test(JSON.stringify(b)), seventh: /"role":"7"/.test(JSON.stringify(b)) });

// ---------- Sonidos de las lecciones (notas que suenan: frecuencia, duración, retraso, intensidad) ----------
export interface Pluck { freq: number; duration: number; delay: number; velocity: number }
const freqOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
export const lessonPosNotes = (s: number, f: number): Pluck[] => [{ freq: freqOf(GTR_OPEN_MIDI[s]! + f), duration: 0.9, delay: 0, velocity: 0.13 }];
export function lessonIntervalNotes(semi: number): Pluck[] {
  const base = 110, r = Math.pow(2, semi / 12);
  return [{ freq: base * 2, duration: 0.8, delay: 0, velocity: 0.12 }, { freq: base * 2 * r, duration: 0.8, delay: 0.45, velocity: 0.12 },
    { freq: base * 2, duration: 0.9, delay: 1.0, velocity: 0.1 }, { freq: base * 2 * r, duration: 0.9, delay: 1.0, velocity: 0.1 }];
}
export function lessonScaleNotes(l: Lesson): Pluck[] {
  const r = l.listenScale; if (!r) return [];
  const baseMidi = 12 * ((r.octave || 3) + 1) + PC(r.root);
  return r.steps.map((st, k) => ({ freq: freqOf(baseMidi + st), duration: 0.45, delay: k * 0.32, velocity: 0.12 }));
}
/** lessonPlayChordName: la primera forma de guitarra; si no hay, null (se usa playChordAudio). */
export function lessonChordNotes(ch: string): Pluck[] | null {
  const v = getChordVoicings(ch)[0];
  return v ? voicingFreqs(v.shape).map((f, k) => ({ freq: f, duration: 1.2, delay: k * 0.02, velocity: 0.1 })) : null;
}
/** El sonido de «¡Lo has clavado!» del ejercicio con micrófono. */
export const SUCCESS_NOTES: Pluck[] = [{ freq: 1318.5, duration: 0.25, delay: 0, velocity: 0.08 }, { freq: 1760, duration: 0.35, delay: 0.12, velocity: 0.08 }];

// ---------- Camino ----------
export interface PathNode extends PathNodeDef { unit: number }
export const PATH_NODES: PathNode[] = LEARN_PATH.flatMap((u, ui) => u.nodes.map((n) => ({ ...n, unit: ui })));
export function pathIsDone(scores: Scores, n: PathNodeDef): boolean {
  if (n.type === 'lesson') return !!lessonsProgress(scores)[n.ref];
  return !!obj(scores.pathDone)[`${n.type}:${n.ref}`];
}
export function pathStartIndex(scores: Scores): number { const u = Number(scores.pathStart) || 0; return PATH_NODES.findIndex((n) => n.unit === u); }
export function pathNodeUnlocked(scores: Scores, i: number): boolean {
  const start = pathStartIndex(scores);
  if (i <= start) return true;
  return PATH_NODES.slice(start, i).every((n) => pathIsDone(scores, n));
}
export function pathNextNodes(scores: Scores, k = 2): number[] {
  const out: number[] = [];
  for (let i = Math.max(0, pathStartIndex(scores)); i < PATH_NODES.length && out.length < k; i++) if (!pathIsDone(scores, PATH_NODES[i]!)) out.push(i);
  return out;
}
/** pathRecord: marca un paso del camino (p. ej. «ear:intervals»). Devuelve el aviso, o null si ya estaba. */
export function pathRecord(store: LocalStore, key: string, now = new Date()): string | null {
  const scores = store.readScores();
  const d = { ...obj(scores.pathDone) };
  if (d[key]) return null;
  d[key] = localDayKey(now);
  store.writeScores({ ...scores, pathDone: d });
  const node = PATH_NODES.find((n) => `${n.type}:${n.ref}` === key);
  return node ? `🗺️ Camino: «${node.label}» superado` : null;
}
export function setPathLevel(store: LocalStore, u: number): string {
  store.writeScores({ ...store.readScores(), pathStart: u, pathLevelAsked: true });
  return `Empiezas en «${LEARN_PATH[u]!.title}»`;
}

// ---------- Historial de práctica (bumpPracticeHistory) ----------
export function bumpPracticeHistory(store: LocalStore, kind: 'min' | 'rc' | 'gh' | 'ear' | 'bpm', value: number, now = new Date()): void {
  const scores = store.readScores();
  const day = localDayKey(now);
  const hist = { ...obj(scores.history) } as Record<string, Record<string, number>>;
  const d = { ...(hist[day] || { min: 0, rcAcc: 0, ghAcc: 0, ear: 0, earOk: 0, bpm: 0 }) };
  if (kind === 'min') d.min = (d.min || 0) + value;
  else if (kind === 'rc') d.rcAcc = Math.max(d.rcAcc || 0, value);
  else if (kind === 'gh') d.ghAcc = Math.max(d.ghAcc || 0, value);
  else if (kind === 'ear') { d.ear = (d.ear || 0) + 1; d.earOk = (d.earOk || 0) + value; }
  else if (kind === 'bpm') d.bpm = Math.max(d.bpm || 0, value);
  hist[day] = d;
  const keys = Object.keys(hist).sort();
  while (keys.length > 120) delete hist[keys.shift()!];
  store.writeScores({ ...scores, history: hist });
}

// ---------- Entrenador de oído ----------
export const EAR_KEY = 'trasteo_ear_v1';
export interface EarQuestion { pick: number | string; rootMidi: number; opts: (number | string)[] }
export interface EarState { mode: EarMode; level: number; q: EarQuestion | null; streak: number; right: number; total: number; answered: boolean }
export const newEarState = (): EarState => ({ mode: 'intervals', level: 0, q: null, streak: 0, right: 0, total: 0, answered: false });
export function earBest(store: LocalStore, mode: EarMode): number {
  try { return Number(JSON.parse(store.readText(EAR_KEY) || '{}')[mode]) || 0; } catch { return 0; }
}
export function earSave(store: LocalStore, ear: EarState): void {
  try { const s = JSON.parse(store.readText(EAR_KEY) || '{}'); s[ear.mode] = Math.max(s[ear.mode] || 0, ear.streak); store.writeText(EAR_KEY, JSON.stringify(s)); } catch { /* como la actual */ }
}
/** earNew: nueva pregunta. `rnd` es Math.random (inyectable en las pruebas). */
export function earNew(ear: EarState, rnd: () => number = Math.random): EarState {
  const opts = EAR_LEVELS[ear.mode][ear.level]!;
  const pick = opts[Math.floor(rnd() * opts.length)]!;
  const rootMidi = 48 + Math.floor(rnd() * 12);
  return { ...ear, q: { pick, rootMidi, opts }, answered: false };
}
export function earNotes(ear: EarState, slow = false): Pluck[] {
  const q = ear.q; if (!q) return [];
  const out: Pluck[] = [];
  const p = (freq: number, duration: number, delay: number, velocity: number) => out.push({ freq, duration, delay, velocity });
  if (ear.mode === 'intervals') {
    const pick = Number(q.pick);
    p(freqOf(q.rootMidi), 0.9, 0, 0.13);
    p(freqOf(q.rootMidi + pick), 0.9, 0.6, 0.13);
    if (!slow) { p(freqOf(q.rootMidi), 1.1, 1.3, 0.1); p(freqOf(q.rootMidi + pick), 1.1, 1.3, 0.1); }
  } else if (ear.mode === 'chords') {
    const root = SHARP_NOTES[q.rootMidi % 12]!;
    const notes = getChordNotes(root + q.pick);
    const rIdx = PC(root);
    notes.forEach((n, i) => {
      let semi = (PC(n) - rIdx + 12) % 12; if (i > 0 && semi === 0) semi = 12;
      p(freqOf(q.rootMidi + semi), 1.3, slow ? i * 0.3 : i * 0.02, 0.11);
    });
  } else {
    const tonic = 60;
    [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]].forEach((ch, k) => ch.forEach((s) => p(freqOf(tonic + s - 12), 0.6, k * 0.5, 0.07)));
    p(freqOf(tonic + Number(q.pick)), 1.1, 2.3, 0.14);
  }
  return out;
}
export interface EarResult { ear: EarState; ok: boolean; pathMsg: string | null; weekly: boolean; levelUp: boolean }
/** earAnswer: corrige, guarda la mejor racha y el historial, y con 5 seguidos supera el paso del camino. */
export function earAnswer(store: LocalStore, ear0: EarState, val: number | string, now = new Date()): EarResult | null {
  if (!ear0.q || ear0.answered) return null;
  const ear = { ...ear0, answered: true, total: ear0.total + 1 };
  const ok = String(val) === String(ear.q!.pick);
  if (ok) { ear.right++; ear.streak++; } else { ear.streak = 0; }
  let pathMsg: string | null = null, weekly = false;
  if (ear.streak >= 5) { pathMsg = pathRecord(store, 'ear:' + ear.mode, now); weekly = true; }
  earSave(store, ear);
  bumpPracticeHistory(store, 'ear', ok ? 1 : 0, now);
  let levelUp = false;
  if (ok && ear.streak > 0 && ear.streak % 10 === 0 && ear.level < 2) { ear.level++; levelUp = true; }
  return { ear, ok, pathMsg, weekly, levelUp };
}
export function earLabel(mode: EarMode, v: number | string): string {
  if (mode === 'intervals') return (EAR_INTERVALS.find((x) => x[0] === Number(v)) || [0, ''])[1];
  if (mode === 'chords') return (EAR_CHORDS.find((x) => x[0] === v) || ['', ''])[1];
  return ['I · Do', 'II', 'II · Re', 'III', 'III · Mi', 'IV · Fa', 'IV#', 'V · Sol', 'VI', 'VI · La', 'VII', 'VII · Si'][Number(v)] || '';
}

// ---------- Logros (ACHIEVEMENTS y checkAchievements) ----------
export interface AchievementData { bestDaily: number; songs: number; votes: number; rc: number; ghCombo: number; minutes: number; inBand: boolean; lessons: number; founder: number }
export interface Achievement { id: string; icon: string; name: string; desc: string; test(d: AchievementData): boolean; founder?: boolean }
/** Los primeros registrados, con la insignia «Miembro original». */
export const ORIGINAL_MEMBERS = 20;
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'streak3', icon: 'fa-fire', name: 'En marcha', desc: '3 días seguidos', test: (d) => d.bestDaily >= 3 },
  { id: 'streak7', icon: 'fa-fire-flame-curved', name: 'Semana completa', desc: '7 días seguidos', test: (d) => d.bestDaily >= 7 },
  { id: 'streak30', icon: 'fa-crown', name: 'Mes de constancia', desc: '30 días seguidos', test: (d) => d.bestDaily >= 30 },
  { id: 'song1', icon: 'fa-music', name: 'Primera aportación', desc: 'Sube tu primera canción', test: (d) => d.songs >= 1 },
  { id: 'song10', icon: 'fa-book-open', name: 'Cancionero vivo', desc: 'Sube 10 canciones', test: (d) => d.songs >= 10 },
  { id: 'votes10', icon: 'fa-thumbs-up', name: 'Gusta a la gente', desc: '10 votos positivos netos', test: (d) => d.votes >= 10 },
  { id: 'rc5000', icon: 'fa-cube', name: 'Pulso firme', desc: '5.000 puntos en el Salto', test: (d) => d.rc >= 5000 },
  { id: 'gh50', icon: 'fa-guitar', name: 'Mano derecha', desc: 'Combo de 50 en el Mástil', test: (d) => d.ghCombo >= 50 },
  { id: 'hours10', icon: 'fa-clock', name: 'Diez horas', desc: '10 horas de uso', test: (d) => d.minutes >= 600 },
  { id: 'band', icon: 'fa-users', name: 'En la banda', desc: 'Únete a un setlist de grupo', test: (d) => d.inBand },
  { id: 'theory', icon: 'fa-graduation-cap', name: 'Teoría básica', desc: 'Completa todas las lecciones', test: (d) => d.lessons >= 9 },
  { id: 'founder', icon: 'fa-seedling', name: 'Fundador', desc: 'Entre los 1.000 primeros', test: (d) => d.founder > 0 && d.founder <= 1000, founder: true },
  { id: 'founder100', icon: 'fa-gem', name: 'Fundador de oro', desc: 'Entre los 100 primeros', test: (d) => d.founder > 0 && d.founder <= 100, founder: true },
  { id: 'founder10', icon: 'fa-crown', name: 'Miembro original', desc: 'Entre los 20 primeros', test: (d) => d.founder > 0 && d.founder <= ORIGINAL_MEMBERS, founder: true },
];
/** Guarda el número de fundador y devuelve los ids de las insignias de fundador nuevas. */
export function claimFounderBadges(store: LocalStore, founderNumber: number): string[] {
  const s = store.readScores();
  const have = Array.isArray(s.achievements) ? s.achievements as string[] : [];
  const fresh = ACHIEVEMENTS.filter((a) => a.founder && !have.includes(a.id) && a.test({ founder: founderNumber } as AchievementData)).map((a) => a.id);
  store.writeScores({ ...s, founderNumber, achievements: [...have, ...fresh] });
  return fresh;
}
/** checkAchievements: guarda y devuelve los logros nuevos (como la actual, con los datos del dispositivo). */
export function checkAchievements(store: LocalStore, inBand: boolean): Achievement[] {
  const s = store.readScores();
  const comm = obj(s.lastComm);
  const d: AchievementData = {
    bestDaily: Number(s.bestDailyStreak) || 0, songs: Number(comm.songs) || 0, votes: Number(comm.votes) || 0,
    rc: Number(s.rcScore) || 0, ghCombo: Number(s.ghStreak) || 0, minutes: Number(s.minutes) || 0, inBand,
    lessons: Object.keys(lessonsProgress(s)).length, founder: Number(s.founderNumber) || 0,
  };
  const have = new Set(Array.isArray(s.achievements) ? s.achievements as string[] : []);
  const fresh = ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.test(d));
  if (!fresh.length) return [];
  fresh.forEach((a) => have.add(a.id));
  store.writeScores({ ...s, achievements: Array.from(have) });
  return fresh;
}

// Paso del camino que hay que abrir directamente al entrar en Aprende (desde «Tu rutina de hoy»).
let pendingPathStart: number | null = null;
export function setPathStart(i: number): void { pendingPathStart = i; }
export function takePathStart(): number | null { const i = pendingPathStart; pendingPathStart = null; return i; }
