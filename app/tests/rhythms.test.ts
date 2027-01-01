// Ritmos y «Cambios en un minuto» de Aprende: mismos datos, mismo sonido, misma rejilla y mismo guardado que
// la app actual (index.html).
import { describe, expect, it } from 'vitest';
import { loadLegacy, plain } from './legacy';
import { LocalStore } from '../src/data/localStore';
import {
  CHANGE_PAIRS, RHYTHM_CATS, RHYTHM_LIBRARY, changesSparkline, chgData, chgLevel, handAnimSvg, rhythmDemo, rhythmGridHtml, rhythmGridIcons, routineMark, saveChangesResult,
} from '../src/features/learn/rhythms';
import { PATH_NODES } from '../src/features/learn/learn';

const L = loadLegacy();
const memStore = () => { const m = new Map<string, string>(); return new LocalStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }); };
const round = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x)));

const LEGACY = RHYTHM_LIBRARY.filter((r) => !r.v3);
describe('Aprende · Ritmos', () => {
  it('la biblioteca de ritmos, sus estilos y las parejas de Cambios son las de la app actual', () => {
    expect(plain(L.run('RHYTHM_CATS'))).toEqual(plain(RHYTHM_CATS));
    // Los ritmos de la app actual, idénticos (sin las progresiones recomendadas, que solo tiene la v3).
    expect(plain(L.run('RHYTHM_LIBRARY'))).toEqual(plain(LEGACY.map(({ progs: _p, ...r }) => r)));
    // Ritmos nuevos de la v3: sin «Practicar (Salto)» (el Salto de la app clásica no los conoce).
    const extra = RHYTHM_LIBRARY.filter((r) => r.v3);
    expect(extra.length).toBe(51);
    for (const r of extra) { expect(r.salto, r.id).toBeNull(); expect(r.strum.length, r.id).toBe(r.beats * r.sub); expect(r.accents.every((a) => a < r.strum.length), r.id).toBe(true); }
    expect(plain(L.run('CHANGE_PAIRS'))).toEqual(plain(CHANGE_PAIRS));
    expect(RHYTHM_LIBRARY.length).toBeGreaterThan(40);
  });
  it('la demostración toca las mismas notas y golpes, en el mismo orden y momento, en todos los ritmos', () => {
    let total = 0;
    for (const r of LEGACY) {
      L.takePlucks(); L.takeTimers();
      L.run(`playRhythmDemo(${JSON.stringify(r.id)})`);
      const legacy = plain(L.takePlucks());
      const timers = plain(L.takeTimers());
      const d = rhythmDemo(r);
      const mine = d.events.map((e) => (e.kind === 'drum' ? { drum: e.drum, delay: e.delay, velocity: e.velocity } : { freq: e.freq, duration: e.duration, delay: e.delay, velocity: e.velocity }));
      expect(round(mine)).toEqual(round(legacy));
      expect(round([...d.steps.map((s) => s.at), d.end])).toEqual(round(timers));
      total += mine.length;
    }
    expect(total).toBeGreaterThan(3000);
  });
  it('la rejilla de pasos y la mano animada tienen el mismo HTML', () => {
    for (const r of LEGACY) {
      expect(rhythmGridHtml(r)).toBe(L.run(`rhythmGridHtml(RHYTHM_LIBRARY.find(x => x.id === ${JSON.stringify(r.id)}))`));
      expect(handAnimSvg(r.id, (s) => '#AC' + s)).toBe(L.run(`handAnimSvg(${JSON.stringify(r.id)})`));
    }
  });
});

describe('Aprende · Cambios en un minuto', () => {
  it('niveles y gráfica de progreso iguales a chgLevel / changesSparkline', () => {
    for (let n = 0; n <= 80; n++) expect(chgLevel(n)).toEqual(plain(L.chgLevel(n as never)));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let len = 0; len <= 20; len++) {
      const hist = Array.from({ length: len }, (_, i) => ({ d: `2026-12-${String(i + 1).padStart(2, '0')}`, n: Math.floor(rnd() * 70), m: 'tap' as const }));
      expect(changesSparkline(hist)).toBe(L.changesSparkline(hist as never));
    }
  });
  it('guarda récord, historial (30 últimos), minuto de práctica y calentamiento como finishChanges', () => {
    const s = memStore();
    const now = new Date(2026, 11, 20, 10);
    let r = saveChangesResult(s, 'Am-E', 'tap', 14, now);
    expect(r.result).toEqual({ n: 14, prev: 0, record: true });
    expect(r.toast).toBe('🏆 ¡Nuevo récord en Am ↔ E: 14 cambios!');
    r = saveChangesResult(s, 'Am-E', 'tap', 9, now);
    expect(r.result).toEqual({ n: 9, prev: 14, record: false });
    expect(r.toast).toBeNull();
    r = saveChangesResult(s, 'Am-E', 'mic', 0, now);
    expect(r.result).toEqual({ n: 0, prev: 0, record: false });
    for (let i = 0; i < 40; i++) saveChangesResult(s, 'C-G', 'mic', i, now);
    const sc = s.readScores() as Record<string, any>;
    expect(chgData(sc, 'Am-E')).toEqual({ best: 0, bestTap: 14, hist: [{ d: '2026-12-20', n: 14, m: 'tap' }, { d: '2026-12-20', n: 9, m: 'tap' }, { d: '2026-12-20', n: 0, m: 'mic' }] });
    expect(chgData(sc, 'C-G').hist.length).toBe(30);
    expect(chgData(sc, 'C-G').best).toBe(39);
    expect(sc.history['2026-12-20'].min).toBe(43);
    expect(sc.routine).toMatchObject({ day: '2026-12-20', song: false, warm: true });
  });
  it('rutina del día: calentamiento y canción se marcan por día, y el aviso sale como en routineMark', () => {
    const s = memStore();
    const now = new Date(2026, 11, 20, 10);
    expect(routineMark(s, 'warm', now)).toBeNull();
    expect(routineMark(s, 'warm', now)).toBeNull();
    expect(routineMark(s, 'song', now)).toBeNull();          // falta el paso del camino
    // Como en la app actual, el aviso solo sale si no queda ningún paso pendiente en el camino.
    const s2 = memStore();
    s2.writeScores({ lessons: Object.fromEntries(PATH_NODES.filter((n) => n.type === 'lesson').map((n) => [n.ref, true])), pathDone: Object.fromEntries(PATH_NODES.map((n) => [`${n.type}:${n.ref}`, '2026-12-19'])) });
    routineMark(s2, 'song', now);
    expect(routineMark(s2, 'warm', now)).toBe('🎉 ¡Rutina del día completada!');
    const next = new Date(2026, 11, 21, 10);
    routineMark(s, 'warm', next);
    expect((s.readScores() as Record<string, any>).routine).toMatchObject({ day: '2026-12-21', song: false, warm: true });
  });
});

import { normalizeReminderTime, reminderCachePayload, reminderDelay, reminderMessage } from '../src/features/progress/reminder';
describe('Recordatorio diario', () => {
  const now = new Date(2026, 11, 20, 18, 30);
  it('programa el aviso a la hora elegida, hoy o mañana (scheduleReminder)', () => {
    expect(reminderDelay({}, now)).toBeNull();
    expect(reminderDelay({ enabled: true }, now)).toBe(30 * 60000);
    expect(reminderDelay({ enabled: true, time: '18:30' }, now)).toBe(24 * 3600000);
    expect(reminderDelay({ enabled: true, time: '08:00' }, now)).toBe(13.5 * 3600000);
  });
  it('avisa solo si no has practicado 5 minutos hoy y no se ha avisado ya (showPracticeReminder)', () => {
    expect(reminderMessage({ enabled: true }, {}, now)).toBe('Es tu momento de practicar guitarra 🎸');
    expect(reminderMessage({ enabled: true }, { dailyStreak: 4 }, now)).toBe('Llevas 4 días de racha. ¡No la pierdas! 🔥');
    expect(reminderMessage({ enabled: true }, { history: { '2026-12-20': { min: 5 } } }, now)).toBeNull();
    expect(reminderMessage({ enabled: true, lastShown: '2026-12-20' }, {}, now)).toBeNull();
    expect(reminderMessage({ enabled: false }, {}, now)).toBeNull();
  });
  it('copia para el service worker y hora por defecto', () => {
    expect(reminderCachePayload({ enabled: true, time: '19:00' }, { dailyStreak: 3, lastActiveDay: '2026-12-20', history: { '2026-12-20': { min: 7 } } }, now))
      .toEqual({ enabled: true, time: '19:00', streak: 3, practicedDay: now.toISOString().slice(0, 10) });
    expect(reminderCachePayload({ enabled: true }, { lastActiveDay: '2026-12-19' }, now)).toEqual({ enabled: true, streak: 0, practicedDay: null });
    expect(normalizeReminderTime('07:45')).toBe('07:45');
    expect(normalizeReminderTime('')).toBe('19:00');
  });
});

describe('rutina del día: paso del camino', () => {
  it('abrir la lección del camino de hoy marca el paso, y no cambia de paso al completarlo', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const { routinePathKey, routinePathTouched } = await import('../src/features/learn/rhythms');
    const mem = new Map<string, string>();
    const s = new LocalStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); }, removeItem: (k) => { mem.delete(k); } } as Storage);
    const now = new Date(2026, 11, 25, 10);
    s.writeScores({ pathLevelAsked: true, pathStart: 0 });
    const pk = routinePathKey(s.readScores(), now)!;
    expect(pk).toBeTruthy();
    expect(routinePathTouched(s, 'lesson:otra-cosa', now)).toBeNull();
    expect((s.readScores() as Record<string, any>).routine?.path).toBeFalsy();
    routinePathTouched(s, pk, now);
    const r = (s.readScores() as Record<string, any>).routine;
    expect(r.path).toBe(true);
    expect(r.pathKey).toBe(pk);
    expect(routinePathKey(s.readScores(), now)).toBe(pk);
  });
});

describe('iconos de los ritmos', () => {
  it('cada paso de la rejilla lleva su icono y conserva el símbolo como texto', () => {
    for (const r of RHYTHM_LIBRARY) {
      const plain = rhythmGridHtml(r), icons = rhythmGridIcons(r);
      expect((icons.match(/<svg class="rhy-ic /g) ?? []).length, r.id).toBe(r.beats * r.sub);
      expect(icons.replace(/<svg class="rhy-ic .*?<\/svg><span class="sr-only">(.)<\/span>/gu, '$1')).toBe(plain);
    }
  });
});
