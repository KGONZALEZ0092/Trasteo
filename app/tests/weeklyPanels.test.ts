import { describe, expect, it } from 'vitest';
import { LocalStore } from '../src/data/localStore';
import { weeklyDaysLeft, weeklyRoutineDay, currentWeeklyChallenge, isoWeekKey } from '../src/features/progress/weekly';
import { routineItems, routineWarmup } from '../src/ui/list/DailyPanels';

function mem(): Storage {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(k) ?? null, key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); }, setItem: (k, v) => { m.set(k, String(v)); } };
}

describe('rutina de hoy y reto semanal', () => {
  it('días que quedan: lunes 7, domingo «termina hoy» (1)', () => {
    expect(weeklyDaysLeft(new Date(2026, 11, 21, 12))).toBe(7);
    expect(weeklyDaysLeft(new Date(2026, 11, 27, 12))).toBe(1);
  });
  it('tercer día de rutina completa supera «Completa la rutina 3 días» una sola vez', () => {
    const now = new Date(2026, 11, 30, 12); // semana del vals: incluye routine3
    expect(currentWeeklyChallenge(now).tasks.some((t) => t.k === 'routine3')).toBe(true);
    const store = new LocalStore(mem());
    store.writeScores({ weekly: { week: isoWeekKey(now), done: {}, routineDays: ['2026-12-28', '2026-12-29'], synced: {} } });
    expect(weeklyRoutineDay(store, now)).toMatch(/Completa la rutina 3 días/);
    expect(weeklyRoutineDay(store, now)).toBeNull();
    const w = store.readScores().weekly as { done: Record<string, string>; routineDays: string[] };
    expect(w.done.routine3).toBe('2026-12-30');
    expect(w.routineDays).toHaveLength(3);
  });
  it('rutina: sin test de nivel el paso del camino no cuenta; calentamiento con ritmo de Salto', () => {
    const now = new Date(2026, 11, 21, 12);
    const { items, doneN } = routineItems({ routine: { day: '2026-12-21', warm: true, song: true } }, now);
    expect(doneN).toBe(2);
    expect(items[1]!.label).toBe('Haz el test de nivel y empieza tu camino');
    expect(routineWarmup(now).salto).toBeTruthy();
    expect(routineItems({ routine: { day: '2026-12-20', warm: true, song: true } }, now).doneN).toBe(0);
  });
});
