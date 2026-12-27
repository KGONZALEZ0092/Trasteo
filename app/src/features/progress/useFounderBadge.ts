// Número de fundador: lo asigna el servidor (user_scores.founder_number). Al entrar con la sesión iniciada se guarda en
// el dispositivo y, la primera vez, se celebra la insignia que corresponda.
import { useEffect } from 'react';
import { getSupabase } from '../../data/supabase';
import { usePrefs } from '../../state/prefs';
import { showBadgeUnlock } from '../../ui/badgeUnlock';
import { ACHIEVEMENTS, claimFounderBadges } from '../learn/learn';

export function useFounderBadge(userId: string | null): void {
  const { store, tr } = usePrefs();
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    // Con margen para que el registro del día cree antes la fila del usuario.
    const t = setTimeout(async () => {
      try {
        const { data } = await getSupabase().from('user_scores').select('founder_number').eq('user_id', userId).maybeSingle();
        const n = Number(data?.founder_number) || 0;
        if (!alive || !n) return;
        const ids = claimFounderBadges(store, n);
        // Solo se enseña la mejor (la última de la lista).
        const best = ACHIEVEMENTS.filter((a) => ids.includes(a.id)).pop();
        if (best) showBadgeUnlock([best], tr.tx);
      } catch { /* sin conexión: la próxima vez */ }
    }, 6000);
    return () => { alive = false; clearTimeout(t); };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
}
