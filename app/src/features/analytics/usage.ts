// Estadísticas de uso anónimas: solo «qué se usó y cuántas veces al día» (supabase/migrations/
// 20261225120000_estadisticas_uso.sql). No se envía ningún dato personal ni identificador del dispositivo.
// Los eventos se juntan y se mandan cada pocos segundos (y al salir de la app) en una sola llamada.
import { getSupabase } from '../../data/supabase';

type Ev = { e: string; k?: string };
let queue: Ev[] = [];
let timer: number | null = null;
let hooked = false;
const VISIT_KEY = 'trasteo_usage_visit_day';

function flush() {
  if (timer != null) { window.clearTimeout(timer); timer = null; }
  if (!queue.length || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  const batch = queue.splice(0, 50);
  try { void getSupabase().rpc('track_usage', { p_events: batch }).then(() => {}, () => {}); } catch { /* sin Supabase */ }
  if (queue.length) schedule();
}
function schedule() { if (timer == null) timer = window.setTimeout(flush, 5000); }

/** Cuenta un uso: `event` (p. ej. 'tool', 'song', 'band') y una clave opcional (id de canción, pestaña…). */
export function track(event: string, key?: string | number) {
  if (typeof window === 'undefined') return;
  if (!hooked) { hooked = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); }
  queue.push(key == null || key === '' ? { e: event } : { e: event, k: String(key).slice(0, 80) });
  if (queue.length > 200) queue = queue.slice(-200);
  schedule();
}

/** Una visita por dispositivo y día (para contar cuántas personas usan la app cada día, sin identificarlas). */
export function trackVisit() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(VISIT_KEY) === today) return;
    localStorage.setItem(VISIT_KEY, today);
  } catch { /* sin almacenamiento: se cuenta igual */ }
  track('visit');
}
