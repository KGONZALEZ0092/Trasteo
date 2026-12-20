// Racha diaria (dailyCheckin de la app actual): cada día que entras sumas 5 puntos, más 1 por cada día de
// racha (máx. +10), con bonus a los 7 (+20) y 30 días (+100). Con sesión lo calcula el servidor
// (claim_daily_checkin); sin sesión, el dispositivo. Se guarda en trasteo_scores_v1, compartido con la actual.
import type { SupabaseClient } from '@supabase/supabase-js';
import { localDayKey, type LocalStore } from '../../data/localStore';

export function dailyPointsFor(streak: number): number {
  let pts = 5 + Math.min(Math.max(0, streak - 1), 10);
  if (streak === 7) pts += 20;
  if (streak === 30) pts += 100;
  return pts;
}

/** ¿Falta registrar el día de hoy? (como el aviso de visibilitychange de la app actual). */
export function needsDailyCheckin(store: LocalStore, now = new Date()): boolean {
  return store.readScores().lastActiveDay !== localDayKey(now);
}

/** Registra el día. Devuelve los puntos ganados y la racha, o null si hoy ya contaba. */
export async function dailyCheckin(store: LocalStore, sb: SupabaseClient | null, userId: string | null, now = new Date()): Promise<{ earned: number; streak: number } | null> {
  const scores = { ...store.readScores() } as Record<string, unknown> & { dailyStreak?: number; bestDailyStreak?: number; dailyPoints?: number; lastActiveDay?: string };
  const today = localDayKey(now);
  let earned = 0; let streak = scores.dailyStreak || 0;
  if (sb && userId) {
    try {
      const { data, error } = await sb.rpc('claim_daily_checkin');
      if (error) throw error;
      const row = (Array.isArray(data) ? data[0] : data) as { earned?: number; daily_streak?: number; best_daily_streak?: number; daily_points?: number } | null;
      if (row) {
        earned = row.earned || 0;
        streak = row.daily_streak || 0;
        scores.dailyStreak = streak;
        scores.bestDailyStreak = Math.max(scores.bestDailyStreak || 0, row.best_daily_streak || 0);
        scores.dailyPoints = row.daily_points || 0;
        scores.lastActiveDay = today;
      }
    } catch { /* sin el script del servidor: se calcula en el dispositivo, como la app actual */ }
  }
  if (!earned && scores.lastActiveDay !== today) {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    streak = scores.lastActiveDay === localDayKey(y) ? (scores.dailyStreak || 0) + 1 : 1;
    earned = dailyPointsFor(streak);
    scores.dailyStreak = streak;
    scores.bestDailyStreak = Math.max(scores.bestDailyStreak || 0, streak);
    scores.dailyPoints = (scores.dailyPoints || 0) + earned;
    scores.lastActiveDay = today;
  }
  // Se vuelve a leer por si la app actual cambió otros campos mientras tanto.
  store.writeScores({ ...store.readScores(), dailyStreak: scores.dailyStreak, bestDailyStreak: scores.bestDailyStreak, dailyPoints: scores.dailyPoints, lastActiveDay: scores.lastActiveDay });
  return earned > 0 ? { earned, streak } : null;
}

export function streakMessage(r: { earned: number; streak: number }): string {
  const bonus = r.streak === 7 ? ' · ¡bonus semana!' : r.streak === 30 ? ' · ¡bonus mes!' : '';
  return `🔥 Racha de ${r.streak} ${r.streak === 1 ? 'día' : 'días'} · +${r.earned} puntos${bonus}`;
}
