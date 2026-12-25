// Cuenta: perfil y preferencias en la nube, suscripción PRO y borrado de la cuenta.
// Mismas tablas y formatos que la app actual; cada operación devuelve un Result (los errores no se ocultan).
import type { SupabaseClient } from '@supabase/supabase-js';
import { fail, ok, type Result } from './result';

/** Campos de preferencias que la app actual sube a profiles.preferences (syncPrefsToCloud). */
export const CLOUD_PREF_KEYS = ['instrument', 'notation', 'leftHanded', 'fontSizePx', 'uiScale', 'fontFamilyKey', 'scrollSpeedMultiplier',
  'uiLanguage', 'darkMode', 'isProMode', 'accentTheme', 'handsFreeEnabled', 'followSystemDark'] as const;

export function cloudPreferences(rawPrefs: Record<string, unknown>, baseSongMeta: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of CLOUD_PREF_KEYS) if (rawPrefs[k] !== undefined) out[k] = rawPrefs[k];
  out.baseSongMeta = baseSongMeta;
  return out;
}

const isMissingPrefsColumn = (e: { code?: string; message?: string }) => e.code === '42703' || /preferences/.test(e.message ?? '') && /does not exist|schema cache/.test(e.message ?? '');

export async function saveProfilePrefs(sb: SupabaseClient, userId: string, artistName: string, preferences: Record<string, unknown>, now = new Date()): Promise<Result<null>> {
  try {
    const { error } = await sb.from('profiles').upsert({ id: userId, artist_name: artistName, preferences, updated_at: now.toISOString() });
    // Si la base de datos aún no tiene la columna «preferences» (falta 20261231130000_perfil_preferencias.sql),
    // los ajustes siguen en el dispositivo y no se avisa de un error en cada inicio.
    if (error && isMissingPrefsColumn(error)) return ok(null);
    return error ? fail(error) : ok(null);
  } catch (e) { return fail(e); }
}

export async function fetchProfile(sb: SupabaseClient, userId: string): Promise<Result<{ artistName: string | null; preferences: Record<string, unknown> | null }>> {
  try {
    const { data, error } = await sb.from('profiles').select('artist_name, preferences').eq('id', userId).maybeSingle();
    if (error && isMissingPrefsColumn(error)) {
      const r = await sb.from('profiles').select('artist_name').eq('id', userId).maybeSingle();
      return r.error ? fail(r.error) : ok({ artistName: r.data?.artist_name ?? null, preferences: null });
    }
    if (error) return fail(error);
    const p = data?.preferences;
    return ok({ artistName: data?.artist_name ?? null, preferences: p && typeof p === 'object' && !Array.isArray(p) ? p as Record<string, unknown> : null });
  } catch (e) { return fail(e); }
}

export async function createProfile(sb: SupabaseClient, userId: string, artistName: string): Promise<Result<null>> {
  try {
    const { error } = await sb.from('profiles').upsert({ id: userId, artist_name: artistName });
    return error ? fail(error) : ok(null);
  } catch (e) { return fail(e); }
}

/** PRO activo (refreshProStatus): suscripción activa, de prueba o con pago pendiente, con 3 días de gracia. */
export function isProSubscription(s: { status?: string | null; current_period_end?: string | null } | null, now = Date.now()): boolean {
  if (!s) return false;
  const graceOk = !s.current_period_end || new Date(s.current_period_end).getTime() > now - 3 * 86400000;
  return ['active', 'trialing', 'past_due'].includes(String(s.status)) && graceOk;
}

export interface ProSubscription { status: string | null; plan_interval: string | null; current_period_end: string | null; cancel_at_period_end: boolean | null }
export async function fetchSubscription(sb: SupabaseClient, userId: string): Promise<Result<ProSubscription | null>> {
  try {
    const { data, error } = await sb.from('user_subscriptions').select('status, plan_interval, current_period_end, cancel_at_period_end').eq('user_id', userId).maybeSingle();
    if (error) return fail(error);
    return ok((data as ProSubscription | null) ?? null);
  } catch (e) { return fail(e); }
}

export async function fetchProStatus(sb: SupabaseClient, userId: string): Promise<Result<boolean>> {
  try {
    const { data, error } = await sb.from('user_subscriptions').select('status, plan_interval, current_period_end, cancel_at_period_end').eq('user_id', userId).maybeSingle();
    if (error) return fail(error);
    return ok(isProSubscription(data));
  } catch (e) { return fail(e); }
}

/**
 * Eliminar cuenta (deleteUserAccount de la app actual, con B1 corregido): borra los datos sincronizados y llama a
 * la función del servidor que elimina el usuario. Devuelve qué pasos fallaron, para avisar con sinceridad.
 */
export async function deleteAccount(sb: SupabaseClient, userId: string): Promise<{ dataErrors: string[]; accountDeleted: boolean; rpcError: string | null }> {
  const dataErrors: string[] = [];
  const steps: [string, () => PromiseLike<{ error: unknown }>][] = [
    ['user_favorites', () => sb.from('user_favorites').delete().eq('user_id', userId)],
    ['user_song_notes', () => sb.from('user_song_notes').delete().eq('user_id', userId)],
    ['user_setlists', () => sb.from('user_setlists').delete().eq('user_id', userId)],
    ['custom_songs', () => sb.from('custom_songs').delete().eq('user_id', userId)],
    ['profiles', () => sb.from('profiles').delete().eq('id', userId)],
  ];
  for (const [name, op] of steps) {
    try {
      const { error } = await op();
      // Una tabla que no existe (PGRST205) no guarda datos de nadie: no cuenta como fallo.
      if (error && (error as { code?: string }).code !== 'PGRST205') dataErrors.push(name);
    } catch { dataErrors.push(name); }
  }
  let rpcError: string | null = null;
  try {
    const { error } = await sb.rpc('delete_user_account');
    if (error) rpcError = (error as { code?: string; message?: string }).code || (error as { message?: string }).message || 'error';
  } catch (e) { rpcError = String((e as Error)?.message || e); }
  return { dataErrors, accountDeleted: !rpcError, rpcError };
}
