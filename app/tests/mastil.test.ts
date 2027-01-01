// El Mástil de la v3 (features/games/mastil.ts) frente al de Trasteo clásico (index.html), ejecutado en un contexto
// aislado con el mismo estado: carriles, notas que caen, batería y bajo, sonido de cada rasgueo y puntuación.
import { describe, expect, it } from 'vitest';
import vm from 'node:vm';
import { extractLegacyCode, plain } from './legacy';
import { DIFFICULTY, GAME_STYLES, MastilGame, readGameSettings, songChordsForGame, strumPreview, type Difficulty, type GameAudio, type ItemMode, type StrumDir } from '../src/features/games/mastil';
import { gradeFor, mergeStars } from '../src/features/games/mastil';
import { transposeChord } from '../src/music/notes';

const NAMES = [
  'normalizeRoot', 'parseChordSymbol', 'transposeChord', 'keyUsesFlats', 'spellPc', 'noteToFreq', 'getChordNotes', 'getChordVoicings', 'getChordFretShape',
  'voicingFreqs', 'chordPitchClasses', 'chordQualityKey', 'ukuleleShape', 'bassShape',
  'SHARP_NOTES', 'FLAT_TO_SHARP', 'FLAT_NOTES', 'CHORD_SHAPES_GUITAR', 'GTR_OPEN_MIDI', 'OPEN_VOICINGS', 'E_SHAPES', 'A_SHAPES', 'UKE_TUNING', 'BASS_TUNING', 'UKE_COMMON',
  'NOTE_TO_LATIN', 'FLAT_TO_LATIN', 'SCALE_INTERVALS',
  'GH_STYLE_CONFIGS', 'GH_EXTRA_STYLES', 'RC_DIFFICULTY',
  'ghRunning', 'ghNotes', 'ghScore', 'ghCombo', 'ghHits', 'ghAttempts', 'ghBpm', 'ghItemMode', 'ghRhythmStyle', 'ghRhythmStepIndex', 'ghChordStepIndex',
  'ghSongChordSequence', 'ghDifficulty', 'ghBestCombo', 'ghT0', 'ghGenK', 'ghPerfect', 'ghPool',
  'ghCfg', 'ghStepDur', 'ghBeatDur', 'ghBarSteps', 'ghWindows', 'ghChordForStep', 'ghStepPlayable', 'ghLaneForChord', 'ghEnsureNotes',
  'ghPlayStrum', 'ghScheduleBacking', 'ghHitAt', 'rebuildGamePool', 'getActiveSongChordsForGame', 'setGameRhythmStyle',
] as const;

interface Legacy { run(src: string): unknown; take(): unknown[]; judged(): unknown[] }
function loadLegacyGame(): Legacy {
  const prelude = `var notationSystem = 'english', leftHanded = false, ghMicActive = false, ghAnimId = null, ghSpawnTimer = null;
var songs = [], currentSongId = null, currentTranspose = 0, currentCapo = 0;
var __els = { 'gh-root': { value: 'G', disabled: false, querySelector(sel) { return /value="(C|D|E|F|G|A|B)"/.test(sel) ? {} : null; } }, 'gh-scale': { value: 'pent_minor' } };
var document = { getElementById(id) { return __els[id] || null; }, querySelectorAll() { return []; } };
var __calls = [], __judged = [];
function ensureAudio() { return {}; }
function playAcousticString(freq, duration, delay, velocity) { __calls.push(['string', freq, duration, delay, velocity]); }
function playGameDrum(kind, delay, velocity) { __calls.push(['drum', kind, delay, velocity]); }
function playDrumHit(kind, delay, velocity) { __calls.push(['kick', delay, velocity]); }
function playBassNote(note, duration, delay, velocity) { __calls.push(['bass', note, duration, delay, velocity]); }
function ghJudgeFx(lane, ok, text) { __judged.push({ lane, ok, text }); }
function updateGuitarHeroHUD() {} function renderGuitarHeroLanes() {} function ghSaveSettings() {} function ghSyncControls() {}
function stopGuitarHeroLoop() { ghRunning = false; } function resetGuitarHeroScore() {}
function ensureSongVersions() {} function getActiveVersion(s) { return s.versions[0]; }
`;
  const code = prelude + extractLegacyCode(NAMES) + `
Object.assign(GH_STYLE_CONFIGS, GH_EXTRA_STYLES);
globalThis.__lg = { run(src) { return eval(src); }, take() { const c = __calls; __calls = []; return c; }, judged() { const j = __judged; __judged = []; return j; } };`;
  const ctx = vm.createContext({});
  vm.runInContext(code, ctx);
  return (ctx as { __lg: Legacy }).__lg;
}

function recorder(): GameAudio & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  return {
    calls,
    string: (f, d, dl, v) => { calls.push(['string', f, d, dl, v]); },
    drum: (k, dl, v) => { calls.push(['drum', k, dl, v]); },
    kick: (dl, v) => { calls.push(['kick', dl, v]); },
    bass: (n, d, dl, v) => { calls.push(['bass', n, d, dl, v]); },
  };
}
const round = (x: unknown): unknown => JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)));

const L = loadLegacyGame();
function setLegacy(o: { style: string; difficulty: Difficulty; mode: ItemMode; root: string; scale: string; bpm?: number }) {
  L.run(`ghRhythmStyle = ${JSON.stringify(o.style)}; ghDifficulty = ${JSON.stringify(o.difficulty)}; ghItemMode = ${JSON.stringify(o.mode)};
    __els['gh-root'].value = ${JSON.stringify(o.root)}; __els['gh-scale'].value = ${JSON.stringify(o.scale)}; ghBpm = ${o.bpm ?? 'ghCfg().bpm'};
    ghNotes = []; ghGenK = 0; ghSchedK = -1; ghCurT = 0; ghRunning = false; ghScore = 0; ghCombo = 0; ghHits = 0; ghAttempts = 0; ghBestCombo = 0;
    ghPerfect = 0; ghGood = 0; ghMissCount = 0; ghExtra = 0; ghOffsetSum = 0; ghOffsetN = 0; rebuildGamePool();`);
  L.take(); L.judged();
}
function makeV3(o: { style: string; difficulty: Difficulty; mode: ItemMode; root: string; scale: string; bpm?: number }) {
  const rec = recorder();
  const g = new MastilGame(rec); g.arcade = false; g.barsPerChord = 1;
  g.style = o.style; g.difficulty = o.difficulty; g.itemMode = o.mode; g.root = o.root; g.scale = o.scale as MastilGame['scale'];
  g.bpm = o.bpm ?? GAME_STYLES[o.style]!.bpm;
  g.rebuildPool();
  return { g, rec };
}
const STYLES = Object.keys(GAME_STYLES);
const noteKey = (n: { k: number; t: number; lane: number; label: string; chord: string; isChord: boolean; strumDir: StrumDir | null; accent: boolean }) =>
  ({ k: n.k, t: n.t, lane: n.lane, label: n.label, chord: n.chord, isChord: n.isChord, strumDir: n.strumDir, accent: n.accent });

describe('Mástil: igual que en Trasteo clásico', () => {
  it('los mismos 23 estilos, con sus grupos, y las mismas dificultades', () => {
    const legacyStyles = plain(L.run('GH_STYLE_CONFIGS')) as Record<string, { group?: string }>;
    // la clásica asigna los grupos al construir el selector
    L.run(`Object.keys(GH_STYLE_CONFIGS).forEach(k => { if (!GH_STYLE_CONFIGS[k].group) GH_STYLE_CONFIGS[k].group = ({ pop: 'Pop, rock y balada', rock: 'Pop, rock y balada', ballad: 'Pop, rock y balada', folk: 'Pop, rock y balada', balada68: 'Pop, rock y balada', waltz: 'Pop, rock y balada', blues: 'Pop, rock y balada', rumba: 'Flamenco', reggae: 'Funk, reggae y groove', funky: 'Funk, reggae y groove', cumbia: 'Latino y Sudamérica', bossa: 'Jazz y bossa' })[k] || 'Pop, rock y balada'; })`);
    expect(Object.keys(legacyStyles)).toEqual(STYLES);
    expect(STYLES.length).toBe(23);
    expect(plain(L.run('GH_STYLE_CONFIGS'))).toEqual(plain(GAME_STYLES));
    const d = plain(L.run('RC_DIFFICULTY')) as Record<string, { name: string; good: number; perfect: number; mult: number }>;
    for (const k of Object.keys(DIFFICULTY)) expect({ name: d[k]!.name, good: d[k]!.good, perfect: d[k]!.perfect, mult: d[k]!.mult }).toEqual(DIFFICULTY[k as Difficulty]);
  });

  it('carriles y notas que caen: todos los estilos, tónicas, dificultades y modos', () => {
    let n = 0;
    for (const style of STYLES) for (const root of ['C', 'G', 'A', 'F', 'B']) for (const difficulty of Object.keys(DIFFICULTY) as Difficulty[]) for (const mode of ['chords', 'notes'] as ItemMode[]) {
      const scale = mode === 'notes' ? (['pent_minor', 'pent_major', 'blues', 'major'] as const)[n % 4]! : 'pent_minor';
      const o = { style, difficulty, mode, root, scale };
      setLegacy(o);
      const { g } = makeV3(o);
      expect(g.pool).toEqual(plain(L.run('ghPool')));
      L.run('ghEnsureNotes(24)'); g.ensureNotes(24);
      const ln = plain(L.run('ghNotes')) as Parameters<typeof noteKey>[0][];
      expect(g.notes.map(noteKey)).toEqual(ln.map(noteKey));
      expect(round(g.windows())).toEqual(round(L.run('ghWindows()')));
      n++;
    }
    expect(n).toBe(23 * 5 * 4 * 2);
  });

  it('modo «Canción»: carriles y acordes de la canción abierta', () => {
    const content = '[Am]Hola [G]que tal [F]bien [E7]y tú [Am]otra [C/G]vez [Dm7]fin [Bb]más';
    for (const shift of [0, 2, -3]) {
      L.run(`songs = [{ id: 7, title: 'Mi canción', artist: 'Yo', key: 'Am', versions: [{ content: ${JSON.stringify(content)}, key: 'Am' }] }]; currentSongId = 7; currentTranspose = ${shift}; currentCapo = 0;`);
      const o = { style: 'pop', difficulty: 'normal' as Difficulty, mode: 'chords' as ItemMode, root: 'G', scale: 'song' };
      setLegacy(o);
      const legacySong = plain(L.run('getActiveSongChordsForGame()'));
      const song = songChordsForGame(content, shift, transposeChord, 'Mi canción — Yo', 'Am');
      expect(song).toEqual(legacySong);
      const rec = recorder(); const g = new MastilGame(rec); g.arcade = false; g.barsPerChord = 1;
      Object.assign(g, { style: 'pop', difficulty: 'normal', itemMode: 'chords', root: 'G', scale: 'song', bpm: 96, song });
      g.rebuildPool();
      expect(g.pool).toEqual(plain(L.run('ghPool')));
      L.run('ghEnsureNotes(30)'); g.ensureNotes(30);
      expect(g.notes.map(noteKey)).toEqual((plain(L.run('ghNotes')) as Parameters<typeof noteKey>[0][]).map(noteKey));
    }
    expect(songChordsForGame('sin acordes', 0, transposeChord, 'X', 'Em')).toEqual({ title: 'X', chords: ['Em'], sequence: ['Em'] });
  });

  it('batería, bajo y cuenta atrás: los mismos sonidos en el mismo instante', () => {
    for (const style of STYLES) {
      const o = { style, difficulty: 'normal' as Difficulty, mode: 'chords' as ItemMode, root: 'D', scale: 'pent_minor' };
      setLegacy(o);
      const { g, rec } = makeV3(o);
      for (let t = -0.5; t < 12; t += 0.37) { L.run(`ghScheduleBacking(${t})`); g.scheduleBacking(t); }
      expect(round(rec.calls)).toEqual(round(L.take()));
    }
  });

  it('cada rasgueo suena igual (abajo, arriba, apagado, bajo y rasgueo flamenco)', () => {
    for (const style of ['pop', 'rock', 'rumba', 'funky', 'solea', 'bossa']) {
      const o = { style, difficulty: 'normal' as Difficulty, mode: 'chords' as ItemMode, root: 'A', scale: 'pent_minor' };
      setLegacy(o);
      const { g, rec } = makeV3(o);
      for (const chord of ['C', 'Am', 'G7', 'Fmaj7', 'Bb', 'E', 'Dm7', 'F#m']) for (const dir of ['down', 'up', 'mute', 'bass', 'rasg'] as StrumDir[]) for (const curT of [0, 0.7]) {
        L.run(`ghCurT = ${curT}; ghPlayStrum(${JSON.stringify(chord)}, ${JSON.stringify(dir)}, true, 0.05)`);
        g.curT = curT; g.playStrum(chord, dir, true, 0.05);
      }
      expect(round(rec.calls)).toEqual(round(L.take()));
    }
  });

  it('puntuación: aciertos, perfectos, otro acorde, fuera de ritmo y micrófono', () => {
    for (const [style, difficulty] of [['rumba', 'normal'], ['funky', 'hard'], ['pop', 'easy'], ['solea', 'master']] as [string, Difficulty][]) {
      const o = { style, difficulty, mode: 'chords' as ItemMode, root: 'A', scale: 'pent_minor' };
      setLegacy(o);
      const { g, rec } = makeV3(o);
      L.run('ghRunning = true; ghEnsureNotes(16)'); g.running = true; g.ensureNotes(16);
      const notes = g.notes.slice();
      const judged: unknown[] = [];
      let i = 0;
      for (const n of notes) {
        // a tiempo, un poco pronto, tarde, otro carril, fuera de ritmo, con micrófono…
        const kind = i++ % 6;
        const t = kind === 0 ? n.t : kind === 1 ? n.t - 0.03 : kind === 2 ? n.t + 0.06 : kind === 5 ? n.t + 0.012 : n.t;
        const lane = kind === 3 ? (n.lane + 1) % g.pool.length : kind === 4 ? -1 : n.lane;
        const tt = kind === 4 ? n.t + 0.5 * g.stepDur() : t;
        const mic = kind === 5;
        L.run(`ghHitAt(${lane}, ${tt}, { mic: ${mic} })`);
        const r = g.hitAt(lane, tt, mic);
        if (r) judged.push(r);
      }
      expect(round(judged)).toEqual(round(L.judged()));
      expect(round(rec.calls)).toEqual(round(L.take()));
      const st = plain(L.run('({ s: ghScore, c: ghCombo, h: ghHits, a: ghAttempts, b: ghBestCombo, p: ghPerfect, g: ghGood, x: ghExtra, o: ghOffsetSum, n: ghOffsetN })'));
      expect(round({ s: g.score, c: g.combo, h: g.hits, a: g.attempts, b: g.bestCombo, p: g.perfect, g: g.good, x: g.extra, o: g.offsetSum, n: g.offsetN })).toEqual(round(st));
      expect(g.notes.map((n) => n.result)).toEqual((plain(L.run('ghNotes')) as { result: unknown }[]).map((n) => n.result));
    }
  });

  it('elegir estilo trae su tempo y su tónica', () => {
    for (const style of STYLES) {
      L.run(`__els['gh-root'].value = 'G'; setGameRhythmStyle(${JSON.stringify(style)})`);
      const g = new MastilGame(recorder()); g.arcade = false; g.barsPerChord = 1; g.root = 'G'; g.setStyle(style);
      expect({ bpm: g.bpm, root: g.root }).toEqual(plain(L.run(`({ bpm: ghBpm, root: __els['gh-root'].value })`)));
    }
  });

  it('ajustes guardados y vista previa del rasgueo', () => {
    expect(readGameSettings('{"style":"bossa","difficulty":"hard","bpm":300}')).toEqual({ style: 'bossa', difficulty: 'hard', bpm: 180, barsPerChord: 0, practice: false, autoTempo: false });
    expect(readGameSettings('{"style":"nada","difficulty":"x"}')).toEqual({ style: 'rumba', difficulty: 'normal', bpm: 100, barsPerChord: 0, practice: false, autoTempo: false });
    expect(readGameSettings('no es json')).toEqual({ style: 'rumba', difficulty: 'normal', bpm: 100, barsPerChord: 0, practice: false, autoTempo: false });
    expect(strumPreview(GAME_STYLES.rumba!)).toBe('↓↑ ✕↑ ↓↑ ✕↑');
  });

  it('el fotograma da por falladas las notas pasadas, con el margen del micrófono', () => {
    let now = 0;
    const g = new MastilGame(recorder(), () => now); g.barsPerChord = 1;
    g.style = 'rock'; g.bpm = 120; g.rebuildPool(); g.start();
    now = 2000 + 1000 * 0.4; // t = 0,4 s: la nota de 0 s queda atrás
    g.frame(0.5);
    expect(g.missCount).toBe(0);
    g.frame(0);
    expect(g.missCount).toBeGreaterThan(0);
    expect(g.combo).toBe(0);
  });
});

describe('Mástil · cambios de acorde más pausados', () => {
  it('cada acorde dura 2 compases en Fácil y Normal, 1 en Difícil y Maestro, o lo elegido', () => {
    const g = new MastilGame(recorder()); g.root = 'G'; g.setStyle('pop');
    const bar = g.barSteps();
    const per = (bars: number) => { const seen: string[] = []; for (let b = 0; b < 8; b++) seen.push(g.chordForStep(b * bar)); return seen.filter((c, i) => i % bars !== 0 && c !== seen[i - 1]).length; };
    g.difficulty = 'normal'; expect(g.chordBars()).toBe(2); expect(per(2)).toBe(0);
    g.difficulty = 'master'; expect(g.chordBars()).toBe(1);
    g.barsPerChord = 4; expect(g.chordBars()).toBe(4); expect(per(4)).toBe(0);
  });
  it('flamenco con cambios cada 2 compases: un acorde por tramo, sin cambios dentro del compás', () => {
    const g = new MastilGame(recorder()); g.root = 'A'; g.setStyle('solea'); g.difficulty = 'easy';
    const bar = g.barSteps();
    for (let b = 0; b < 4; b++) { const set = new Set(Array.from({ length: bar }, (_, s) => g.chordForStep(b * bar + s))); expect(set.size).toBe(1); }
  });
  it('avisa del próximo cambio de acorde', () => {
    const g = new MastilGame(recorder()); g.root = 'G'; g.setStyle('pop'); g.barsPerChord = 1;
    const nx = g.nextChange(0);
    expect(nx).not.toBeNull();
    expect(nx!.chord).not.toBe(g.chordForStep(0));
    expect(nx!.inSec).toBeCloseTo(g.barSteps() * g.stepDur(), 5);
  });
});


describe('Héroe del Mástil: práctica, tempo que sube y puntos débiles', () => {
  let wall = 0;
  const mk = () => { wall = 0; const g = new MastilGame(recorder(), () => wall); g.setStyle('rumba'); g.difficulty = 'normal'; g.barsPerChord = 1; g.itemMode = 'chords'; g.rebuildPool(); return g; };
  it('el modo práctica para el tiempo en el primer acorde nuevo hasta tocarlo', () => {
    const g = mk(); g.practice = true; g.start();
    wall = (0.05 - g.t0) * 1000; g.frame();
    expect(g.hold).not.toBeNull();
    const held = g.hold!; wall += 5000; g.frame();
    expect(g.curT).toBeCloseTo(held.t, 5); expect(held.result).toBeNull(); expect(g.missCount).toBe(0);
    const r = g.hitAt(held.lane, g.now());
    expect(r?.ok).toBe(true); expect(g.hold).toBeNull();
  });
  it('el tempo sube 5 BPM tras 4 compases sin fallos y no pasa del objetivo', () => {
    const g = mk(); g.autoTempo = true; g.bpm = 100; g.start();
    expect(g.bpm).toBe(70); expect(g.tempoTarget).toBe(100);
    const kc = g.barSteps() * 4; let up: number | null = null;
    for (let i = 0; i < 4000 && !up; i++) {
      wall += 16; const t = g.now();
      g.notes.forEach((n) => { if (!n.result && Math.abs(n.t - t) < 0.02) g.hitAt(n.lane, n.t); });
      up = g.frame().tempoUp;
    }
    expect(up).toBe(75); expect(g.stepOffsetK).toBe(kc);
    g.reset(); expect(g.bpm).toBe(100);
  });
  it('el resumen señala el acorde que más se falla y el cambio más difícil', () => {
    const g = mk();
    const n = (chord: string, prev: string | null) => ({ k: 0, t: 0, lane: 0, label: chord, chord, change: prev !== chord, prev, result: null }) as never;
    for (let i = 0; i < 4; i++) { (g as any).noteStat(n('F', 'C'), true, 0); (g as any).noteStat(n('C', 'F'), false, 0.01); }
    const w = g.weakSpots();
    expect(w.chord?.name).toBe('F'); expect(w.change).toMatchObject({ from: 'C', to: 'F' });
  });
});

describe('Mástil: partidas con final, energía, notas largas y banda que se suma', () => {
  const silent = { string() {}, drum() {}, kick() {}, bass() {} };
  const mk = (clock: () => number) => { const g = new MastilGame(silent, clock); g.setStyle('rumba'); g.difficulty = 'normal'; g.itemMode = 'chords'; g.rebuildPool(); return g; };
  it('la partida termina, da nota y estrellas; las notas largas se mantienen o se sueltan', () => {
    let wall = 0; const g = mk(() => wall); g.start();
    expect(g.endK).toBe(g.roundBars() * g.barSteps());
    let longs = 0, sustained = 0, ended: string | null = null;
    for (wall = 0; wall < 400000 && !ended; wall += 16) {
      const t = g.now();
      for (const n of g.notes) if (!n.result && Math.abs(n.t - t) < 0.01) { g.hitAt(n.lane, n.t); if (n.dur) longs++; }
      const r = g.frame(); if (r.sustained !== null) sustained++; ended = r.ended;
    }
    expect(ended).toBe('done');
    expect(longs).toBeGreaterThan(0); expect(sustained).toBe(longs);
    const res = g.result(); expect(res.stars).toBe(3); expect(res.grade).toBe('S');
    expect(g.bandLevel).toBe(3);
  });
  it('la racha enciende la banda aunque la energía esté baja', () => {
    const wall = 0; const g = mk(() => wall); g.start(); g.energy = 10;
    g.combo = 0; g.frame(); expect(g.bandLevel).toBe(0);
    g.combo = 4; g.frame(); expect(g.bandLevel).toBe(1);
    g.combo = 10; g.frame(); expect(g.bandLevel).toBe(2);
    g.combo = 20; g.frame(); expect(g.bandLevel).toBe(3);
  });
  it('si fallas todo, el público se va', () => {
    let wall = 0; const g = mk(() => wall); g.start(); let ended: string | null = null;
    for (wall = 0; wall < 200000 && !ended; wall += 16) ended = g.frame().ended;
    expect(ended).toBe('fail'); expect(g.result().stars).toBe(0);
  });
  it('con micrófono, un ataque de más (abanico) no resta ni corta la racha', () => {
    let wall = 0; const g = mk(() => wall); g.start();
    wall = 3000; g.frame(); const n = g.notes.find((x) => x.t > 0.5)!;
    g.hitAt(n.lane, n.t, true); const c = g.combo, e = g.energy;
    expect(g.hitAt(n.lane, n.t + 0.12, true)).toBeNull();
    expect(g.combo).toBe(c); expect(g.energy).toBe(e);
  });
  it('mejor marca: solo se guarda si mejora', () => {
    const a = mergeStars(null, 'k', gradeFor(80, false)); expect(a.improved).toBe(true);
    const b = mergeStars(a.json, 'k', gradeFor(70, false)); expect(b.improved).toBe(false); expect(b.best.pct).toBe(80);
  });
});
