// Recordatorio diario (como la app actual): se guarda en trasteo_reminder_v1 y se copia a la caché
// «trasteo-reminder» para que el service worker de la app pueda avisar en segundo plano (periodicsync).
// Con la app abierta, un temporizador avisa a la hora elegida si hoy aún no has practicado 5 minutos.
import { useEffect } from 'react';
import { localDayKey, type LocalStore } from '../../data/localStore';

export const REMINDER_KEY = 'trasteo_reminder_v1';
export interface ReminderCfg { enabled?: boolean; time?: string; lastShown?: string; [k: string]: unknown }
type Scores = Record<string, unknown>;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});

export function readReminder(store: LocalStore): ReminderCfg {
  try { const v = JSON.parse(store.readText(REMINDER_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
const minutesToday = (scores: Scores, today: string) => Number(obj(obj(scores.history)[today]).min) || 0;
/** Lo que se guarda en la caché para el service worker (saveReminderCfg). */
export function reminderCachePayload(cfg: ReminderCfg, scores: Scores, now = new Date()): Record<string, unknown> {
  const today = localDayKey(now);
  return { ...cfg, streak: Number(scores.dailyStreak) || 0, practicedDay: scores.lastActiveDay === today && minutesToday(scores, today) >= 5 ? now.toISOString().slice(0, 10) : null };
}
/** scheduleReminder: milisegundos hasta la próxima hora de aviso, o null si está desactivado. */
export function reminderDelay(cfg: ReminderCfg, now = new Date()): number | null {
  if (!cfg.enabled) return null;
  const [hh, mm] = String(cfg.time || '19:00').split(':').map(Number);
  const at = new Date(now);
  at.setHours(hh!, mm!, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return Math.min(at.getTime() - now.getTime(), 2147483000);
}
/** showPracticeReminder: el texto del aviso si toca darlo ahora (activo, sin práctica hoy y sin aviso hoy). */
export function reminderMessage(cfg: ReminderCfg, scores: Scores, now = new Date()): string | null {
  const today = localDayKey(now);
  if (!cfg.enabled || minutesToday(scores, today) >= 5 || cfg.lastShown === today) return null;
  const streak = Number(scores.dailyStreak) || 0;
  return streak > 1 ? `Llevas ${streak} días de racha. ¡No la pierdas! 🔥` : 'Es tu momento de practicar guitarra 🎸';
}
export const normalizeReminderTime = (v: string): string => (/^\d{2}:\d{2}$/.test(v) ? v : '19:00');

// ---------- Temporizador con la app abierta ----------
let timer: number | undefined;
let notify: (msg: string) => void = () => {};

export async function saveReminder(store: LocalStore, cfg: ReminderCfg): Promise<void> {
  store.writeText(REMINDER_KEY, JSON.stringify(cfg));
  try {
    if ('caches' in window) {
      const c = await caches.open('trasteo-reminder');
      await c.put('reminder-config', new Response(JSON.stringify(reminderCachePayload(cfg, store.readScores()))));
    }
  } catch { /* sin caché: solo funciona con la app abierta */ }
  scheduleReminder(store);
}
export function scheduleReminder(store: LocalStore): void {
  clearTimeout(timer);
  const delay = reminderDelay(readReminder(store));
  if (delay === null) return;
  timer = window.setTimeout(() => showPracticeReminder(store), delay);
}
function showPracticeReminder(store: LocalStore): void {
  const cfg = readReminder(store);
  const msg = reminderMessage(cfg, store.readScores());
  if (msg) {
    try { if (Notification.permission === 'granted') new Notification('Trasteo', { body: msg, tag: 'trasteo-daily' }); } catch { /* sin notificaciones */ }
    notify(msg);
    void saveReminder(store, { ...cfg, lastShown: localDayKey() });
    return;
  }
  scheduleReminder(store);
}

/** Activa o desactiva el recordatorio (toggleDailyReminder). Devuelve el aviso que se muestra. */
export async function toggleReminder(store: LocalStore): Promise<string> {
  const cfg = readReminder(store);
  if (!cfg.enabled) {
    if (!('Notification' in window)) return 'Tu navegador no permite notificaciones';
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return 'Activa las notificaciones de Trasteo en el navegador para recibir el recordatorio';
    const next = { ...cfg, enabled: true, time: cfg.time || '19:00' };
    try {
      // El service worker de la app (scope /Trasteo/) es el que avisa en segundo plano. Si aún no hay ninguno,
      // ready nunca se resuelve: se espera como mucho 3 s.
      const reg = navigator.serviceWorker && await Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 3000))]);
      const ps = reg && (reg as ServiceWorkerRegistration & { periodicSync?: { register(tag: string, o: { minInterval: number }): Promise<void> } }).periodicSync;
      if (ps) await ps.register('trasteo-daily-reminder', { minInterval: 60 * 60 * 1000 });
    } catch { /* sin aviso en segundo plano */ }
    await saveReminder(store, next);
    return `Te avisaremos cada día a las ${next.time}`;
  }
  await saveReminder(store, { ...cfg, enabled: false });
  return 'Recordatorio desactivado';
}

/** Al arrancar la app (como la actual): programa el aviso del día. */
export function useDailyReminder(store: LocalStore, toast: (msg: string) => void): void {
  useEffect(() => {
    notify = toast;
    scheduleReminder(store);
    return () => clearTimeout(timer);
  }, [store, toast]);
}
