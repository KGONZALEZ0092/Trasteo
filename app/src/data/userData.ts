// Datos del usuario en la nube: favoritas, notas y setlists. Mismo formato que la app actual (con el parche H8),
// pero cada operación devuelve un Result: los errores no se ocultan (B19).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Setlist } from './localStore';
import { fail, ok, type Result } from './result';

type Row = Record<string, unknown>;
const run = async <T>(op: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<Result<T | null>> => {
  try {
    const { data, error } = await op();
    return error ? fail(error) : ok(data);
  } catch (e) {
    return fail(e);
  }
};

// ---------- Favoritas ----------
export async function setFavorite(sb: SupabaseClient, userId: string, songId: string | number, on: boolean): Promise<Result<null>> {
  const r = await run(() => on
    ? sb.from('user_favorites').upsert({ user_id: userId, song_id: songId }, { onConflict: 'user_id,song_id' })
    : sb.from('user_favorites').delete().eq('user_id', userId).eq('song_id', songId));
  return r.ok ? ok(null) : r;
}

/** Sube las favoritas locales y devuelve la unión con las de la nube (como syncAllUserDataFromCloud). */
export async function syncFavorites(sb: SupabaseClient, userId: string, local: (string | number)[]): Promise<Result<(string | number)[]>> {
  if (local.length) {
    const up = await run(() => sb.from('user_favorites').upsert(local.map((song_id) => ({ user_id: userId, song_id })), { onConflict: 'user_id,song_id' }));
    if (!up.ok) return up;
  }
  const r = await run(() => sb.from('user_favorites').select('song_id').eq('user_id', userId));
  if (!r.ok) return r;
  const cloud = ((r.value as Row[] | null) ?? []).map((x) => x.song_id as string | number);
  return ok(Array.from(new Set([...local, ...cloud])));
}

// ---------- Notas ----------
/** Guarda una nota; si queda vacía, se borra (como syncNoteToCloud). */
export async function saveNote(sb: SupabaseClient, userId: string, songId: string | number, content: string, now = new Date()): Promise<Result<null>> {
  const clean = String(content || '');
  const r = await run(() => !clean.trim()
    ? sb.from('user_song_notes').delete().eq('user_id', userId).eq('song_id', songId)
    : sb.from('user_song_notes').upsert({ user_id: userId, song_id: songId, content: clean, updated_at: now.toISOString() }, { onConflict: 'user_id,song_id' }));
  return r.ok ? ok(null) : r;
}

export async function fetchNotes(sb: SupabaseClient, userId: string): Promise<Result<Record<string, string>>> {
  const r = await run(() => sb.from('user_song_notes').select('song_id, content').eq('user_id', userId));
  if (!r.ok) return r;
  const out: Record<string, string> = {};
  for (const row of (r.value as Row[] | null) ?? []) if (row.song_id) out[String(row.song_id)] = String(row.content ?? '');
  return ok(out);
}

// ---------- Setlists personales ----------
export function setlistToRow(sl: Setlist, userId: string, now = new Date()): Row {
  return {
    id: sl.id,
    user_id: userId,
    name: sl.name,
    song_ids: Array.isArray(sl.songIds) ? sl.songIds : [],
    song_meta: sl.songMeta && typeof sl.songMeta === 'object' ? sl.songMeta : {},
    updated_at: now.toISOString(),
  };
}

export async function saveSetlist(sb: SupabaseClient, userId: string, sl: Setlist): Promise<Result<null>> {
  if (sl.shared) return fail(new Error('Las setlists de grupo se guardan en shared_setlists'));
  const r = await run(() => sb.from('user_setlists').upsert(setlistToRow(sl, userId), { onConflict: 'id' }));
  return r.ok ? ok(null) : r;
}

export async function deleteSetlist(sb: SupabaseClient, userId: string, setlistId: string): Promise<Result<null>> {
  const r = await run(() => sb.from('user_setlists').delete().eq('user_id', userId).eq('id', setlistId));
  return r.ok ? ok(null) : r;
}

export async function fetchSetlistRows(sb: SupabaseClient, userId: string): Promise<Result<Row[]>> {
  const r = await run(() => sb.from('user_setlists').select('id, name, song_ids, song_meta').eq('user_id', userId));
  return r.ok ? ok((r.value as Row[] | null) ?? []) : r;
}

/**
 * Fusiona las setlists de la nube con las locales, igual que la app actual con el parche H8:
 * la nube manda en nombre y canciones; se conserva todo lo que solo existe en local (p. ej. songMeta si la nube
 * no lo trae); las setlists solo locales (incluidas las de grupo) se mantienen.
 */
export function mergeCloudSetlists(local: Setlist[], rows: Row[]): Setlist[] {
  const map = new Map(local.map((s) => [s.id, s]));
  for (const row of rows) {
    const id = String(row.id);
    const prev = map.get(id) ?? ({} as Partial<Setlist>);
    const cloudMeta = row.song_meta && typeof row.song_meta === 'object' && !Array.isArray(row.song_meta) ? (row.song_meta as Setlist['songMeta']) : null;
    map.set(id, {
      ...prev,
      id,
      name: String(row.name ?? ''),
      songIds: Array.isArray(row.song_ids) ? (row.song_ids as (string | number)[]) : [],
      songMeta: cloudMeta && Object.keys(cloudMeta).length ? cloudMeta : (prev.songMeta ?? {}),
    });
  }
  return Array.from(map.values());
}
