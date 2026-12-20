import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LocalStore, type KeyValueStore } from '../src/data/localStore';
import { reqKey } from '../src/data/requests';
import { dailyCheckin, dailyPointsFor, needsDailyCheckin, streakMessage } from '../src/features/progress/daily';
import { loadLegacy } from './legacy';

type Fn = (...a: unknown[]) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
const L = loadLegacy() as unknown as Record<'dailyPointsFor' | 'reqKey', Fn>;
const memory = (init: Record<string, unknown> = {}): KeyValueStore & { data: Record<string, string> } => {
  const data: Record<string, string> = Object.fromEntries(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
};
const scores = (kv: { data: Record<string, string> }) => JSON.parse(kv.data['trasteo_scores_v1'] || '{}');

describe('racha diaria (igual que la app actual)', () => {
  it('dailyPointsFor da los mismos puntos', () => {
    for (let s = 0; s <= 40; s++) expect(dailyPointsFor(s)).toBe(L.dailyPointsFor(s));
  });
  it('sin sesión: día siguiente suma racha; saltarse un día la reinicia; el mismo día no cuenta dos veces', async () => {
    const kv = memory({ trasteo_scores_v1: { points: 9, dailyStreak: 6, bestDailyStreak: 6, dailyPoints: 50, lastActiveDay: '2026-05-02' } });
    const store = new LocalStore(kv);
    const d = new Date(2026, 4, 3, 9);
    expect(needsDailyCheckin(store, d)).toBe(true);
    expect(await dailyCheckin(store, null, null, d)).toEqual({ earned: 31, streak: 7 });
    expect(scores(kv)).toMatchObject({ points: 9, dailyStreak: 7, bestDailyStreak: 7, dailyPoints: 81, lastActiveDay: '2026-05-03' });
    expect(needsDailyCheckin(store, d)).toBe(false);
    expect(await dailyCheckin(store, null, null, d)).toBeNull();
    expect(await dailyCheckin(store, null, null, new Date(2026, 4, 6, 9))).toEqual({ earned: 5, streak: 1 });
    expect(streakMessage({ earned: 30, streak: 7 })).toBe('🔥 Racha de 7 días · +30 puntos · ¡bonus semana!');
  });
  it('con sesión manda el servidor (claim_daily_checkin)', async () => {
    const kv = memory(); const store = new LocalStore(kv);
    const sb = { rpc: async (n: string) => (n === 'claim_daily_checkin' ? { data: [{ earned: 12, daily_streak: 8, best_daily_streak: 9, daily_points: 140 }], error: null } : { data: null, error: { message: 'x' } }) } as unknown as SupabaseClient;
    const d = new Date(2026, 4, 3, 9);
    expect(await dailyCheckin(store, sb, 'u1', d)).toEqual({ earned: 12, streak: 8 });
    expect(scores(kv)).toMatchObject({ dailyStreak: 8, bestDailyStreak: 9, dailyPoints: 140, lastActiveDay: '2026-05-03' });
  });
  it('si el servidor falla, cuenta en el dispositivo', async () => {
    const kv = memory(); const store = new LocalStore(kv);
    const sb = { rpc: async () => ({ data: null, error: { message: 'function not found' } }) } as unknown as SupabaseClient;
    expect(await dailyCheckin(store, sb, 'u1', new Date(2026, 4, 3, 9))).toEqual({ earned: 5, streak: 1 });
  });
});

describe('peticiones', () => {
  it('reqKey igual que la app actual', () => {
    for (const [t, a] of [['Cómo Camarón', 'Estopa'], ['  HOLA!! ', 'ñu-ü'], ['', '']]) expect(reqKey(t!, a!)).toBe(L.reqKey(t, a));
  });
});
