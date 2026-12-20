// Minutos de uso (como la app actual): la primera vez guarda joinedAt y, cada minuto con la app visible, suma uno
// a myScores.minutes y al historial de práctica del día. Cuentan para el logro «Diez horas» y el perfil.
import { useEffect } from 'react';
import type { LocalStore } from '../../data/localStore';
import { bumpPracticeHistory } from '../learn/learn';

export function markJoined(store: LocalStore, now = new Date()): void {
  const s = store.readScores();
  if (!s.joinedAt) store.writeScores({ ...s, joinedAt: now.toISOString() });
}
export function tickUsageMinute(store: LocalStore, now = new Date()): void {
  const s = store.readScores();
  store.writeScores({ ...s, minutes: (Number(s.minutes) || 0) + 1 });
  bumpPracticeHistory(store, 'min', 1, now);
}
export function useUsageMinutes(store: LocalStore): void {
  useEffect(() => {
    markJoined(store);
    const id = window.setInterval(() => { if (!document.hidden) tickUsageMinute(store); }, 60000);
    return () => clearInterval(id);
  }, [store]);
}
