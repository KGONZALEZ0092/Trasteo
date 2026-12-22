// Reto semanal (WEEKLY_CHALLENGES, weeklyEvent y syncWeeklyTasks de la app actual). El estado vive en
// trasteo_scores_v1 → weekly, el mismo que usa la app actual; la v3 solo marca las tareas que ya hace
// (de momento «Sube una canción o versión») y las envía al servidor como la actual.
import type { SupabaseClient } from '@supabase/supabase-js';
import { localDayKey, type LocalStore } from '../../data/localStore';

export interface WeeklyTask { k: string; label: string }
export interface WeeklyChallengeDef { title: string; icon: string; tasks: WeeklyTask[] }
export interface WeeklyState { week: string; done: Record<string, string>; routineDays: string[]; synced: Record<string, boolean> }

export const WEEKLY_CHALLENGES: readonly WeeklyChallengeDef[] = [
    { title: 'Semana de rumba', icon: 'fa-fire', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:rumba', label: 'Mástil: rumba flamenca' },
        { k: 'upload', label: 'Sube una canción o versión' } ] },
    { title: 'Semana pop', icon: 'fa-star', tasks: [
        { k: 'dosdedos:pop44', label: 'Dos manos: pop/rock con un 70%' },
        { k: 'mastil:pop', label: 'Mástil: pop' },
        { k: 'routine3', label: 'Completa la rutina 3 días' } ] },
    { title: 'Semana bossa', icon: 'fa-umbrella-beach', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:bossa', label: 'Mástil: bossa nova' },
        { k: 'ear', label: 'Oído: 5 aciertos seguidos' } ] },
    { title: 'Semana del blues', icon: 'fa-guitar', tasks: [
        { k: 'dosdedos:blues', label: 'Dos manos: blues shuffle con un 70%' },
        { k: 'mastil:blues', label: 'Mástil: blues de 12 compases' },
        { k: 'upload', label: 'Sube una canción o versión' } ] },
    { title: 'Semana del reggae', icon: 'fa-sun', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:reggae', label: 'Mástil: reggae' },
        { k: 'routine3', label: 'Completa la rutina 3 días' } ] },
    { title: 'Semana de baladas', icon: 'fa-heart', tasks: [
        { k: 'dosdedos:balada68', label: 'Dos manos: balada 6/8 con un 70%' },
        { k: 'mastil:ballad', label: 'Mástil: balada' },
        { k: 'ear', label: 'Oído: 5 aciertos seguidos' } ] },
    { title: 'Semana funk', icon: 'fa-bolt', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:funky', label: 'Mástil: funk en semicorcheas' },
        { k: 'upload', label: 'Sube una canción o versión' } ] },
    { title: 'Semana del vals', icon: 'fa-compact-disc', tasks: [
        { k: 'dosdedos:vals34', label: 'Dos manos: vals 3/4 con un 70%' },
        { k: 'mastil:waltz', label: 'Mástil: vals' },
        { k: 'routine3', label: 'Completa la rutina 3 días' } ] },
    { title: 'Semana latina', icon: 'fa-drum', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:cumbia', label: 'Mástil: cumbia' },
        { k: 'ear', label: 'Oído: 5 aciertos seguidos' } ] },
    { title: 'Semana del rock', icon: 'fa-hand-fist', tasks: [
        { k: 'dosdedos:eighths', label: 'Dos manos: corcheas con un 70%' },
        { k: 'mastil:rock', label: 'Mástil: rock' },
        { k: 'upload', label: 'Sube una canción o versión' } ] },
    { title: 'Semana folk', icon: 'fa-tree', tasks: [
        { k: 'eco', label: 'Eco rítmico: termina una partida con un 70%' },
        { k: 'mastil:folk', label: 'Mástil: country / folk' },
        { k: 'routine3', label: 'Completa la rutina 3 días' } ] },
    { title: 'Semana del tango', icon: 'fa-masks-theater', tasks: [
        { k: 'dosdedos:habanera', label: 'Dos manos: habanera con un 70%' },
        { k: 'mastil:balada68', label: 'Mástil: balada 6/8' },
        { k: 'ear', label: 'Oído: 5 aciertos seguidos' } ] }
];

export function isoWeekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

export function currentWeeklyChallenge(now = new Date()): WeeklyChallengeDef & { week: string } {
  const wk = isoWeekKey(now);
  const [y, w] = wk.split('-W').map(Number) as [number, number];
  return { week: wk, ...WEEKLY_CHALLENGES[(y * 53 + w) % WEEKLY_CHALLENGES.length]! };
}

export function weeklyState(scores: Record<string, unknown>, now: Date): WeeklyState {
  const wk = isoWeekKey(now);
  const cur = scores.weekly as Partial<WeeklyState> | undefined;
  const s: WeeklyState = cur && cur.week === wk
    ? { week: wk, done: { ...(cur.done || {}) }, routineDays: [...(cur.routineDays || [])], synced: { ...(cur.synced || {}) } }
    : { week: wk, done: {}, routineDays: [], synced: {} };
  return s;
}

/** weeklyEvent: marca la tarea si es de este reto. Devuelve el aviso a mostrar, o null si no cuenta. */
export function weeklyEvent(store: LocalStore, key: string, now = new Date()): string | null {
  const ch = currentWeeklyChallenge(now);
  const scores = store.readScores();
  const s = weeklyState(scores, now);
  const task = ch.tasks.find((t) => t.k === key || (t.k === 'ear' && key.startsWith('ear')));
  if (!task || s.done[task.k]) return null;
  s.done[task.k] = localDayKey(now);
  store.writeScores({ ...scores, weekly: s });
  const n = ch.tasks.filter((t) => s.done[t.k]).length;
  return n === 3 ? `🏆 ¡Reto «${ch.title}» completado! +250 puntos` : `🏁 Reto semanal: «${task.label}» superada (${n}/3) +50`;
}

/** syncWeeklyTasks: envía al servidor las tareas hechas aún no enviadas (complete_weekly_task). */
export async function syncWeeklyTasks(sb: SupabaseClient, store: LocalStore, now = new Date()): Promise<void> {
  const s = weeklyState(store.readScores(), now);
  for (const k of Object.keys(s.done)) {
    if (s.synced[k]) continue;
    try {
      const { data, error } = await sb.rpc('complete_weekly_task', { p_week: s.week, p_task: k.replace(/[^a-z0-9_:]/g, '') });
      const d = data as { ok?: boolean; reason?: string } | null;
      if (!error && d && (d.ok || d.reason === 'full')) {
        const latest = store.readScores();
        const st = weeklyState(latest, now);
        st.synced[k] = true;
        store.writeScores({ ...latest, weekly: st });
      }
    } catch { break; }
  }
}

/** weeklyDaysLeft: días que quedan incluido hoy (el reto cambia el lunes). */
export function weeklyDaysLeft(now = new Date()): number {
  return 8 - (now.getDay() || 7);
}

/** weeklyRoutineDay: cuenta el día de hoy como día de rutina completa; al tercero marca «routine3». */
export function weeklyRoutineDay(store: LocalStore, now = new Date()): string | null {
  const scores = store.readScores();
  const s = weeklyState(scores, now);
  const day = localDayKey(now);
  if (s.routineDays.includes(day)) return null;
  s.routineDays.push(day);
  store.writeScores({ ...scores, weekly: s });
  return s.routineDays.length >= 3 ? weeklyEvent(store, 'routine3', now) : null;
}

/** loadWeeklyParticipants: cuántos músicos participan esta semana (solo lectura). */
export async function loadWeeklyParticipants(sb: SupabaseClient, now = new Date()): Promise<number | null> {
  try {
    const { count, error } = await sb.from('weekly_challenge_ranking').select('user_id', { count: 'exact', head: true }).eq('week', isoWeekKey(now));
    return !error && typeof count === 'number' ? count : null;
  } catch { return null; }
}
