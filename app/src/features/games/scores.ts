// Récords de los juegos (recordGameScore y pushMyScores de Trasteo clásico): se guardan en trasteo_scores_v1,
// compartido con la clásica, y con sesión iniciada se suben a user_scores (la fila del propio usuario) para el ranking.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { LocalStore } from '../../data/localStore';

type Scores = Record<string, unknown>;
const num = (v: unknown) => Number(v) || 0;

/** Devuelve true si es un récord nuevo (puntos o racha). */
export function recordGameScore(store: LocalStore, game: 'gh' | 'rc' | 'eco' | 'manos' | 'notas', score: number, streak: number, difficulty: string): boolean {
  const s: Scores = store.readScores();
  let improved = false;
  if ((score || 0) > num(s[game + 'Score'])) { s[game + 'Score'] = score; s[game + 'ScoreDiff'] = difficulty || ''; improved = true; }
  if ((streak || 0) > num(s[game + 'Streak'])) { s[game + 'Streak'] = streak; improved = true; }
  if (improved) store.writeScores(s);
  return improved;
}

/** sharedMyName: el alias si no es un correo; si no, «Un miembro». */
export const sharedName = (name: string | null | undefined): string => {
  const n = String(name || '').trim();
  return n && n.indexOf('@') === -1 ? n : 'Un miembro';
};

/** pushMyScores: la fila del usuario en user_scores, con los mismos campos que la clásica. */
export async function pushUserScores(sb: SupabaseClient, userId: string, name: string, store: LocalStore, prefs: { instrument: string; leftHanded: boolean }): Promise<void> {
  const s = store.readScores();
  const inst = (s.instrument as string) || ({ guitar: 'guitar', ukulele: 'ukulele', piano: 'piano', bass: 'bass' } as Record<string, string>)[prefs.instrument] || 'guitar';
  try {
    await sb.from('user_scores').upsert({
      user_id: userId,
      display_name: sharedName(name),
      rc_best_score: num(s.rcScore),
      rc_best_streak: num(s.rcStreak),
      gh_best_score: num(s.ghScore),
      gh_best_combo: num(s.ghStreak),
      instrument: inst,
      left_handed: typeof s.leftHanded === 'boolean' ? s.leftHanded : !!prefs.leftHanded,
      instagram: (s.instagram as string) || null,
      joined_at: (s.joinedAt as string) || null,
      minutes_used: num(s.minutes),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  } catch { /* sin conexión: se subirá la próxima vez */ }
}
