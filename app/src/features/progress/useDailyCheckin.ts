// Registra la racha diaria al abrir la v3 (y al volver a ella otro día), como la app actual:
// solo con la sesión iniciada (sin cuenta no hay racha ni aviso, igual que la rutina y el reto semanal).
import { useEffect, useRef } from 'react';
import { getSupabase } from '../../data/supabase';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { dailyCheckin, needsDailyCheckin, streakMessage } from './daily';

export function useDailyCheckin(): void {
  const { store, toast, tr } = usePrefs();
  const auth = useOptionalAuth();
  const user = auth ? auth.user : null;
  const busy = useRef(false);
  const userId = user === undefined ? undefined : user?.id ?? null;

  useEffect(() => {
    if (!userId) return; // aún se comprueba la sesión, o no hay sesión: sin racha
    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const r = await dailyCheckin(store, getSupabase(), userId);
        if (r) {
          // Como welcomePopupStreak: si se está dando la bienvenida, la racha va en ella; si no, aviso a los 1,8 s.
          const text = streakMessage(r);
          if (!auth?.showStreakInWelcome(text)) setTimeout(() => { if (!auth?.showStreakInWelcome(text)) toast(tr.tx(text)); }, 1800);
        }
      } finally { busy.current = false; }
    };
    void run();
    const onVis = () => { if (!document.hidden && needsDailyCheckin(store)) void run(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [userId, store, toast, tr]); // eslint-disable-line react-hooks/exhaustive-deps
}
