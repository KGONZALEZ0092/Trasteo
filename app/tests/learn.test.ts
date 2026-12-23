// «Aprende» (lecciones, camino, oído y logros) da lo mismo que la app actual.
import { describe, expect, it } from 'vitest';
import { loadLegacy, plain } from './legacy';
import { LocalStore } from '../src/data/localStore';
import {
  ACHIEVEMENTS, EAR_CHORDS, EAR_INTERVALS, EAR_LEVELS, LEARN_PATH, LESSONS, LESSONS_EN, LEVEL_OPTIONS, PATH_NODES, SUCCESS_NOTES,
  boardRoles, checkAchievements, earAnswer, earBest, earLabel, earNew, earNotes, lessonChordNotes, lessonFretboardSvg, lessonIntervalNotes,
  lessonPosNotes, lessonScaleNotes, lessonsFor, markLessonDone, newEarState, noteNameFromPc, pathIsDone, pathNextNodes, pathNodeUnlocked,
  pathRecord, pathStartIndex, setPathLevel, type EarMode,
} from '../src/features/learn/learn';

const L = loadLegacy();
const run = <T = unknown>(src: string): T => plain(L.run(src)) as T;
const plucks = () => plain(L.takePlucks()) as unknown[];
const memStore = () => { const m = new Map<string, string>(); return new LocalStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }); };

describe('Aprende · datos y lecciones', () => {
  it('lecciones, inglés, camino, niveles, oído y logros son los de la app actual', () => {
    expect(LESSONS.filter((l) => !l.v3)).toEqual(run('LESSONS_ES_COPY'));
    expect(Object.fromEntries(Object.entries(LESSONS_EN).filter(([k]) => !['cifrado', 'tecnicas', 'barre', 'caged', 'compas', 'septimas', 'colores', 'grados', 'tablatura', 'menores', 'quintas', 'cadencias', 'modos', 'blues', 'notasguia', 'afinacion', 'dinamica'].includes(k)))).toEqual(run('LESSONS_EN'));
    // La v3 añade pasos de Eco rítmico y Dos dedos (v3: true); el resto es idéntico a la app clásica.
    const classic = (u: typeof LEARN_PATH) => u.map((x) => ({ ...x, nodes: x.nodes.filter((n) => !n.v3) }));
    expect(classic(LEARN_PATH)).toEqual(run('LEARN_PATH'));
    expect(PATH_NODES.filter((n) => !n.v3).map(({ unit: _u, ...n }) => n)).toEqual((run('PATH_NODES') as { unit: number }[]).map(({ unit: _u, ...n }) => n));
    expect(LEVEL_OPTIONS).toEqual(run('LEVEL_OPTIONS'));
    expect([EAR_INTERVALS, EAR_CHORDS, EAR_LEVELS]).toEqual(run('[EAR_INTERVALS, EAR_CHORDS, EAR_LEVELS]'));
    expect(ACHIEVEMENTS.map(({ test: _t, ...a }) => a)).toEqual(run('ACHIEVEMENTS.map(({ test, ...a }) => a)'));
    expect(LESSONS.filter((l) => !l.v3)).toHaveLength(9);
  });
  it('el texto de las lecciones en español e inglés (applyLessonLanguage)', () => {
    for (const lang of ['es', 'en', 'fr']) {
      expect(lessonsFor(lang).filter((l) => !l.v3)).toEqual(run(`uiLanguage = ${JSON.stringify(lang)}; applyLessonLanguage(); LESSONS`));
    }
    run("uiLanguage = 'es'; applyLessonLanguage()");
  });
  it('el mástil de cada lección es el mismo SVG (zurdos, Do Re Mi) y suena igual', () => {
    const strip = (h: string) => h.replace(/ onclick="[^"]*"/g, '').replace(/ data-[sf]="\d+"/g, '');
    let n = 0;
    for (const notation of ['english', 'latin'] as const) for (const leftHanded of [false, true]) {
      L.setNotation(notation); L.setLeftHanded(leftHanded);
      for (const l of LESSONS) {
        if (!l.board || l.v3) continue;
        const v3 = lessonFretboardSvg(l.board, { leftHanded, notation, accent: (s) => '#AC' + s });
        expect(strip(v3)).toBe(strip(String(L.lessonFretboardSvg(l.board as never))));
        expect((v3.match(/data-s=/g) ?? []).length).toBe((String(L.lessonFretboardSvg(l.board as never)).match(/onclick=/g) ?? []).length);
        expect((({ seventh: _s, ...r }) => r)(boardRoles(l.board))).toEqual({ third: /"role":"3"/.test(JSON.stringify(l.board)), fifth: /"role":"5"/.test(JSON.stringify(l.board)) });
        n++;
      }
    }
    L.setNotation('english'); L.setLeftHanded(false);
    expect(n).toBe(8 * 4);
    for (let pc = 0; pc < 12; pc++) expect(noteNameFromPc(pc, 'english')).toBe(L.noteNameFromPc(pc as never));
    for (let s = 0; s < 6; s++) for (let f = 0; f <= 12; f++) { L.lessonPlayPos(s as never, f as never); expect(lessonPosNotes(s, f)).toEqual(plucks()); }
    for (let semi = 1; semi <= 12; semi++) { L.lessonPlayInterval(semi as never); expect(lessonIntervalNotes(semi)).toEqual(plucks()); }
    LESSONS.filter((l) => !l.v3).forEach((l, i) => { L.lessonPlayScale(i as never); expect(lessonScaleNotes(l)).toEqual(plucks()); });
    for (const ch of ['C', 'Cm', 'G', 'Am', 'F', 'Dm7', 'G7', 'Cmaj7', 'Bb', 'F#m']) {
      L.lessonPlayChordName(ch as never);
      const legacy = plucks();
      expect(lessonChordNotes(ch) ?? [{ chordAudio: ch }]).toEqual(legacy);
    }
    expect(SUCCESS_NOTES).toHaveLength(2);
  });
  it('lección completada: guarda y avisa solo la primera vez', () => {
    const st = memStore();
    expect(markLessonDone(st, 'notas', 'quiz', new Date('2026-12-20T10:00:00Z'))).toBe('✅ Lección completada (1/26)');
    expect(markLessonDone(st, 'notas', 'mic')).toBeNull();
    expect(st.readScores().lessons).toEqual({ notas: { at: '2026-12-20T10:00:00.000Z', how: 'quiz' } });
    LESSONS.filter((l) => l.id !== 'notas' && l.id !== 'pentatonica').forEach((l) => markLessonDone(st, l.id, 'mic'));
    expect(markLessonDone(st, 'pentatonica', 'quiz')).toBe('🎓 ¡Has completado todas las lecciones!');
  });
});

describe('Aprende · camino', () => {
  it('pasos hechos, desbloqueados y siguientes como en la actual, para muchos estados', () => {
    const states: Record<string, unknown>[] = [
      {}, { pathStart: 0, pathLevelAsked: true }, { pathStart: 2 }, { pathStart: 5 },
      { lessons: { cuerdas: {}, notas: {} } }, { lessons: { cuerdas: {}, notas: {} }, pathDone: { 'salto:pulse': '2026-12-01' } },
      { pathStart: 1, lessons: { acordes: {} }, pathDone: { 'salto:universal': 'x', 'mastil:pop': 'x' } },
      { lessons: Object.fromEntries(LESSONS.map((l) => [l.id, {}])), pathDone: Object.fromEntries(PATH_NODES.filter((n) => n.type !== 'lesson').map((n) => [`${n.type}:${n.ref}`, 'x'])) },
    ];
    // Los pasos nuevos de la v3 (Eco rítmico, Dos dedos) se dan por hechos: así el resto se compara con la app clásica.
    const v3Done = Object.fromEntries(PATH_NODES.filter((n) => n.v3).map((n) => [`${n.type}:${n.ref}`, 'x']));
    const classicIdx = PATH_NODES.map((n, i) => (n.v3 ? -1 : PATH_NODES.slice(0, i).filter((m) => !m.v3).length));
    for (const sc0 of states) {
      const sc = { ...sc0, pathDone: { ...((sc0.pathDone as object) ?? {}), ...v3Done } };
      run(`myScores = ${JSON.stringify(sc0)}`);
      expect(classicIdx[pathStartIndex(sc)]).toBe(run('pathStartIndex()'));
      PATH_NODES.forEach((n, i) => {
        if (n.v3) return;
        const j = classicIdx[i];
        expect(pathIsDone(sc, n)).toBe(run(`pathIsDone(PATH_NODES[${j}])`));
        expect(pathNodeUnlocked(sc, i)).toBe(run(`pathNodeUnlocked(${j})`));
      });
      for (const k of [1, 2, 3]) expect(pathNextNodes(sc, k).map((i) => classicIdx[i])).toEqual(run(`pathNextNodes(${k})`));
    }
  });
  it('superar un paso y elegir nivel se guardan como en la actual', () => {
    const st = memStore();
    const now = new Date(2026, 11, 20, 12);
    expect(pathRecord(st, 'ear:intervals', now)).toBe('🗺️ Camino: «Oído: primeros intervalos» superado');
    expect(pathRecord(st, 'ear:intervals', now)).toBeNull();
    expect(st.readScores().pathDone).toEqual({ 'ear:intervals': '2026-12-20' });
    expect(setPathLevel(st, 2)).toBe('Empiezas en «Ritmo y soltura»');
    expect(st.readScores()).toMatchObject({ pathStart: 2, pathLevelAsked: true, pathDone: { 'ear:intervals': '2026-12-20' } });
  });
});

describe('Aprende · oído', () => {
  it('las notas de cada pregunta (normal y despacio) y los nombres de respuesta son los de la actual', () => {
    let n = 0;
    for (const mode of ['intervals', 'chords', 'degrees'] as EarMode[]) for (let level = 0; level < 3; level++) {
      for (const pick of EAR_LEVELS[mode][level]!) for (const rootMidi of [48, 53, 59]) {
        const ear = { ...newEarState(), mode, level, q: { pick, rootMidi, opts: EAR_LEVELS[mode][level]! } };
        run(`ear = ${JSON.stringify(ear)}`);
        for (const slow of [false, true]) { L.earPlay(slow as never); expect(earNotes(ear, slow)).toEqual(plucks()); n++; }
        expect(earLabel(mode, pick)).toBe(L.earLabel(mode as never, pick as never));
      }
    }
    expect(n).toBe(300); // 50 respuestas posibles × 3 tónicas × normal y despacio
  });
  it('nueva pregunta con el mismo azar que la actual', () => {
    const seq = [0.1, 0.9, 0.5, 0.33, 0.99, 0.0];
    for (const mode of ['intervals', 'chords', 'degrees'] as EarMode[]) for (let level = 0; level < 3; level++) {
      let i = 0; const rnd = () => seq[i++ % seq.length]!;
      const q = earNew({ ...newEarState(), mode, level }, rnd).q;
      let j = 0;
      const legacyQ = run(`(() => { const seq = ${JSON.stringify(seq)}; let j = 0; const r = Math.random; Math.random = () => seq[j++ % seq.length];
        ear = { mode: ${JSON.stringify(mode)}, level: ${level}, q: null, streak: 0, right: 0, total: 0, answered: false };
        const opts = EAR_LEVELS[ear.mode][ear.level]; const pick = opts[Math.floor(Math.random() * opts.length)]; const rootMidi = 48 + Math.floor(Math.random() * 12);
        Math.random = r; return { pick, rootMidi, opts }; })()`);
      void j;
      expect(q).toEqual(legacyQ);
    }
  });
  it('responder: racha, mejor marca, historial, subir de nivel y paso del camino con 5 seguidos', () => {
    const st = memStore();
    const now = new Date(2026, 11, 20, 12);
    let ear = earNew(newEarState(), () => 0);
    const r1 = earAnswer(st, ear, 'x', now)!;
    expect(r1.ok).toBe(false);
    expect(earAnswer(st, r1.ear, ear.q!.pick)).toBeNull(); // ya respondida
    ear = r1.ear;
    for (let k = 1; k <= 10; k++) {
      ear = earNew(ear, () => 0);
      const r = earAnswer(st, ear, ear.q!.pick, now)!;
      expect(r.ok).toBe(true);
      expect(r.pathMsg).toBe(k === 5 ? '🗺️ Camino: «Oído: primeros intervalos» superado' : null);
      expect(r.weekly).toBe(k >= 5);
      expect(r.levelUp).toBe(k === 10);
      ear = r.ear;
    }
    expect(ear).toMatchObject({ level: 1, streak: 10, right: 10, total: 11 });
    expect(earBest(st, 'intervals')).toBe(10);
    expect((st.readScores().history as Record<string, unknown>)['2026-12-20']).toEqual({ min: 0, rcAcc: 0, ghAcc: 0, ear: 11, earOk: 10, bpm: 0 });
  });
});

describe('Aprende · logros', () => {
  it('mismos datos que achievementData de la actual y solo se avisan una vez', () => {
    const st = memStore();
    st.writeScores({ bestDailyStreak: 7, lessons: Object.fromEntries(LESSONS.map((l) => [l.id, {}])), lastComm: { songs: 1, votes: 3 }, founderNumber: 50 });
    const fresh = checkAchievements(st, true).map((a) => a.id);
    const d = plain(L.achievementData({ founder_number: 50 } as never, { songs: 1, votes: 3 } as never, { bestDaily: 7, inBand: true, lessons: 9 } as never)) as never;
    expect(fresh).toEqual(ACHIEVEMENTS.filter((a) => a.test(d)).map((a) => a.id));
    expect(fresh).toEqual(['streak3', 'streak7', 'song1', 'band', 'theory', 'founder', 'founder100']);
    expect(checkAchievements(st, true)).toEqual([]);
  });
});

describe('Minutos de uso', () => {
  it('guarda la fecha de alta una vez y suma un minuto (total e historial del día) como la app actual', async () => {
    const { markJoined, tickUsageMinute } = await import('../src/features/progress/usageMinutes');
    const st = memStore();
    const t0 = new Date(2026, 11, 20, 10, 0);
    markJoined(st, t0); markJoined(st, new Date(2027, 0, 1));
    tickUsageMinute(st, t0); tickUsageMinute(st, t0);
    const s = st.readScores() as Record<string, unknown>;
    expect(s.joinedAt).toBe(t0.toISOString());
    expect(s.minutes).toBe(2);
    expect((s.history as Record<string, { min: number }>)['2026-12-20']!.min).toBe(2);
  });
});
