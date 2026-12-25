// «Mi semana»: resumen de los últimos 7 días con lo que ya guarda el dispositivo (historial diario de práctica,
// racha, récords y canciones abiertas). No inventa datos: lo que no se ha registrado sale como 0 o no se muestra.
import type { SongStats } from '../../data/localStore';
import { localDayKey } from '../../data/localStore';

type Hist = Record<string, { min?: number; ghAcc?: number; rcAcc?: number; ear?: number; earOk?: number; bpm?: number }>;
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export interface WeekSummary {
  days: { key: string; min: number }[];
  minutes: number;
  prevMinutes: number;
  daysPracticed: number;
  streak: number;
  bestAcc: number;
  earPct: number | null;
  earCount: number;
  maxBpm: number;
  songs: { id: string; title: string; artist: string }[];
  songCount: number;
}

export function weekSummary(scores: Record<string, unknown>, stats: Record<string, SongStats>, songs: { id: string | number; title: string; artist: string }[], now = new Date()): WeekSummary {
  const hist = (scores.history && typeof scores.history === 'object' ? scores.history : {}) as Hist;
  const dayKey = (back: number) => { const d = new Date(now); d.setDate(d.getDate() - back); return localDayKey(d); };
  const days = Array.from({ length: 7 }, (_, i) => { const key = dayKey(6 - i); return { key, min: num(hist[key]?.min) }; });
  const prevMinutes = Array.from({ length: 7 }, (_, i) => num(hist[dayKey(7 + i)]?.min)).reduce((a, b) => a + b, 0);
  let bestAcc = 0, ear = 0, earOk = 0, maxBpm = 0;
  for (const d of days) { const h = hist[d.key] || {}; bestAcc = Math.max(bestAcc, num(h.ghAcc), num(h.rcAcc)); ear += num(h.ear); earOk += num(h.earOk); maxBpm = Math.max(maxBpm, num(h.bpm)); }
  const since = new Date(now); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 6);
  const byId = new Map(songs.map((s) => [String(s.id), s]));
  const recent = Object.entries(stats).filter(([id, s]) => s.lastOpened >= since.getTime() && byId.has(id)).sort((a, b) => b[1].lastOpened - a[1].lastOpened);
  return {
    days, minutes: days.reduce((a, d) => a + d.min, 0), prevMinutes, daysPracticed: days.filter((d) => d.min > 0).length,
    streak: num(scores.dailyStreak), bestAcc, earPct: ear ? Math.round(earOk / ear * 100) : null, earCount: ear, maxBpm,
    songs: recent.slice(0, 3).map(([id]) => { const s = byId.get(id)!; return { id, title: s.title, artist: s.artist }; }), songCount: recent.length,
  };
}

/** Lunes (o domingo) de una semana con práctica, sin haberlo visto aún esa semana: se sugiere en la portada. */
export function shouldOfferWeek(scores: Record<string, unknown>, sum: WeekSummary, now = new Date()): boolean {
  const dow = now.getDay();
  if (dow !== 0 && dow !== 1) return false;
  return sum.minutes > 0 && scores.weekSummarySeen !== isoWeekTag(now);
}
export function isoWeekTag(now = new Date()): string {
  const d = new Date(now); d.setHours(0, 0, 0, 0); if (d.getDay() === 0) d.setDate(d.getDate() - 1); else if (d.getDay() === 1) d.setDate(d.getDate() - 2); // domingo y lunes: la semana que acaba
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDayKey(d);
}
