// Comentarios de las canciones (tabla public.song_comments; ver 20261231160000_comentarios_canciones.sql).
import { getSupabase } from './supabase';

export interface SongComment { id: number; userId: string; author: string; body: string; createdAt: string; hidden: boolean }
const msg = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e));
/** La tabla aún no existe en la base de datos (falta ejecutar la migración). */
export const commentsMissing = (err: string) => /song_comments/.test(err) && /does not exist|schema cache|not find/i.test(err);

export async function listComments(songId: string): Promise<SongComment[] | { error: string }> {
  try {
    const { data, error } = await getSupabase().from('song_comments').select('id, user_id, author_name, body, created_at, hidden')
      .eq('song_id', songId).order('created_at', { ascending: false }).limit(100);
    if (error) return { error: msg(error) };
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({ id: Number(r.id), userId: String(r.user_id), author: String(r.author_name || ''), body: String(r.body || ''), createdAt: String(r.created_at || ''), hidden: !!r.hidden }));
  } catch (e) { return { error: msg(e) }; }
}

export async function addComment(songId: string, userId: string, author: string, body: string): Promise<SongComment | { error: string }> {
  try {
    const { data, error } = await getSupabase().from('song_comments').insert({ song_id: songId, user_id: userId, author_name: author, body })
      .select('id, user_id, author_name, body, created_at, hidden').single();
    if (error || !data) return { error: msg(error ?? 'sin respuesta') };
    const r = data as Record<string, unknown>;
    return { id: Number(r.id), userId: String(r.user_id), author: String(r.author_name || ''), body: String(r.body || ''), createdAt: String(r.created_at || ''), hidden: !!r.hidden };
  } catch (e) { return { error: msg(e) }; }
}

export async function deleteComment(id: number): Promise<string | null> {
  try { const { error } = await getSupabase().from('song_comments').delete().eq('id', id); return error ? msg(error) : null; } catch (e) { return msg(e); }
}

export async function setCommentHidden(id: number, hidden: boolean): Promise<string | null> {
  try { const { error } = await getSupabase().rpc('admin_set_comment_hidden', { p_comment_id: id, p_hidden: hidden }); return error ? msg(error) : null; } catch (e) { return msg(e); }
}
