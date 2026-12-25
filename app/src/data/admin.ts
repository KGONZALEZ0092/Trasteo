// Administración: denuncias y canciones ocultas. Todo lo que cambia datos pasa por funciones del servidor
// (admin_set_song_hidden, admin_resolve_report) que comprueban que quien llama es administrador
// (supabase/migrations/20261224120000_admin_moderacion.sql). La app no tiene ninguna clave especial.
import { getSupabase } from './supabase';

export interface AdminReport { id: string; song_id: string | null; reason: string | null; details: string | null; contact: string | null; created_at?: string | null; resolved_at?: string | null; resolution?: string | null }
export interface AdminSong { id: string; title: string; artist: string; hidden: boolean }

const msg = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e));

/** ¿La sesión actual es de un administrador? (false si no hay sesión o la migración no está aplicada). */
export async function checkIsAdmin(): Promise<boolean> {
  try { const { data, error } = await getSupabase().rpc('is_app_admin'); return !error && data === true; } catch { return false; }
}

export async function listReports(): Promise<{ reports: AdminReport[]; songs: Record<string, AdminSong> } | { error: string }> {
  try {
    const sb = getSupabase();
    const { data, error } = await sb.from('song_reports').select('*').limit(500);
    if (error) return { error: msg(error) };
    const reports = ((data ?? []) as Record<string, unknown>[]).map((r) => ({ ...r, id: String(r.id), song_id: r.song_id == null ? null : String(r.song_id) })) as AdminReport[];
    reports.sort((a, b) => String(b.created_at ?? b.id).localeCompare(String(a.created_at ?? a.id), undefined, { numeric: true }));
    const ids = [...new Set(reports.map((r) => r.song_id).filter(Boolean))] as string[];
    const songs: Record<string, AdminSong> = {};
    if (ids.length) {
      const { data: s } = await sb.from('songs').select('id, title, artist, hidden').in('id', ids);
      for (const x of (s ?? []) as Record<string, unknown>[]) songs[String(x.id)] = { id: String(x.id), title: String(x.title ?? ''), artist: String(x.artist ?? ''), hidden: !!x.hidden };
    }
    return { reports, songs };
  } catch (e) { return { error: msg(e) }; }
}

export async function listHiddenSongs(): Promise<AdminSong[] | { error: string }> {
  try {
    const { data, error } = await getSupabase().from('songs').select('id, title, artist, hidden').eq('hidden', true).limit(1000);
    if (error) return { error: msg(error) };
    return ((data ?? []) as Record<string, unknown>[]).map((x) => ({ id: String(x.id), title: String(x.title ?? ''), artist: String(x.artist ?? ''), hidden: true }));
  } catch (e) { return { error: msg(e) }; }
}

export async function searchSongs(q: string): Promise<AdminSong[] | { error: string }> {
  try {
    const t = q.trim().replace(/[%,()]/g, ' ');
    if (!t) return [];
    const { data, error } = await getSupabase().from('songs').select('id, title, artist, hidden').or(`title.ilike.%${t}%,artist.ilike.%${t}%`).limit(50);
    if (error) return { error: msg(error) };
    return ((data ?? []) as Record<string, unknown>[]).map((x) => ({ id: String(x.id), title: String(x.title ?? ''), artist: String(x.artist ?? ''), hidden: !!x.hidden }));
  } catch (e) { return { error: msg(e) }; }
}

export async function setSongHidden(songId: string, hidden: boolean, note?: string): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_set_song_hidden', { p_song_id: songId, p_hidden: hidden, p_note: note ?? null }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

/** Marca la canción como revisada (quita «sin revisar») o le quita la marca. */
export async function setSongReviewed(songId: string, reviewed: boolean): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_set_song_reviewed', { p_song_id: songId, p_reviewed: reviewed }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

/** Elimina la canción (queda en la papelera del administrador y se puede restaurar). */
export async function deleteSong(songId: string, note?: string): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_delete_song', { p_song_id: songId, p_note: note ?? null }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

export async function restoreSong(songId: string): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_restore_song', { p_song_id: songId }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

export interface TrashedSong { id: string; title: string; artist: string; deletedAt: string }
export async function listTrash(): Promise<TrashedSong[] | { error: string }> {
  try {
    const { data, error } = await getSupabase().from('songs_trash').select('song_id, data, deleted_at').order('deleted_at', { ascending: false }).limit(500);
    if (error) return { error: msg(error) };
    return ((data ?? []) as Record<string, unknown>[]).map((x) => { const d = (x.data ?? {}) as Record<string, unknown>; return { id: String(x.song_id), title: String(d.title ?? ''), artist: String(d.artist ?? ''), deletedAt: String(x.deleted_at ?? '') }; });
  } catch (e) { return { error: msg(e) }; }
}

export async function resolveReport(reportId: string, resolution: 'ocultada' | 'descartada'): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_resolve_report', { p_report_id: reportId, p_resolution: resolution }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

export interface AdminUser { name: string; email: string | null; provider: string; confirmed: boolean; createdAt: string; lastSignIn: string | null }
export interface AdminUserStats { total: number; confirmed: number; today: number; week: number; month: number; active7: number; recent: AdminUser[] }
/** Resumen de cuentas registradas (solo administradores; ver 20261231120000_admin_usuarios.sql). */
export async function userStats(limit = 50): Promise<AdminUserStats | { error: string }> {
  try {
    const { data, error } = await getSupabase().rpc('admin_user_stats', { p_limit: limit });
    if (error) return { error: msg(error) };
    const d = (data ?? {}) as Record<string, unknown>;
    const n = (k: string) => Number(d[k]) || 0;
    const recent = (Array.isArray(d.recent) ? d.recent : []).map((r: Record<string, unknown>) => ({
      name: String(r.name ?? ''), email: r.email ? String(r.email) : null, provider: String(r.provider ?? 'email'),
      confirmed: !!r.confirmed, createdAt: String(r.created_at ?? ''), lastSignIn: r.last_sign_in_at ? String(r.last_sign_in_at) : null,
    }));
    return { total: n('total'), confirmed: n('confirmed'), today: n('today'), week: n('week'), month: n('month'), active7: n('active7'), recent };
  } catch (e) { return { error: msg(e) }; }
}

export interface UsageRow { day: string; event: string; key: string; count: number }
/** Contadores de uso de los últimos `days` días (solo administradores; ver 20261225120000_estadisticas_uso.sql). */
export async function listUsage(days: number): Promise<UsageRow[] | { error: string }> {
  try {
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    const out: UsageRow[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await getSupabase().from('usage_daily').select('day, event, key, count').gte('day', since).range(from, from + 999);
      if (error) return { error: msg(error) };
      const rows = (data ?? []) as Record<string, unknown>[];
      for (const r of rows) out.push({ day: String(r.day), event: String(r.event), key: String(r.key ?? ''), count: Number(r.count) || 0 });
      if (rows.length < 1000) break;
    }
    return out;
  } catch (e) { return { error: msg(e) }; }
}
