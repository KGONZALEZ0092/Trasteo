// Peticiones de canciones (song_requests, song_requests_ranked y song_request_votes), igual que la app actual.
import type { SupabaseClient } from '@supabase/supabase-js';
import { fail, ok, type Result } from './result';

export interface SongRequest { id: string; title: string; artist: string; votes: number; created_at?: string; fulfilled_at?: string | null; fulfilled_song_id?: string | number | null; fulfilled_by_name?: string | null }

/** reqKey de la app actual: título y artista sin tildes, mayúsculas ni signos. */
export function reqKey(title: string, artist: string): string {
  const n = (s: string) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  return n(title) + '|' + n(artist);
}

export async function fetchRequests(sb: SupabaseClient, userId: string | null): Promise<Result<{ rows: SongRequest[]; myVotes: Set<string> }>> {
  try {
    const { data, error } = await sb.from('song_requests_ranked').select('*').order('votes', { ascending: false }).order('created_at', { ascending: true }).limit(200);
    if (error) return fail(error);
    const myVotes = new Set<string>();
    if (userId) {
      const { data: v } = await sb.from('song_request_votes').select('request_id').eq('user_id', userId);
      ((v || []) as { request_id: string }[]).forEach((x) => myVotes.add(String(x.request_id)));
    }
    return ok({ rows: ((data || []) as SongRequest[]).map((r) => ({ ...r, id: String(r.id) })), myVotes });
  } catch (e) { return fail(e); }
}

export async function createRequest(sb: SupabaseClient, title: string, artist: string, userId: string, name: string | null): Promise<Result<null>> {
  try {
    const { error } = await sb.from('song_requests').insert([{ title, artist, requested_by: userId, requester_name: name }]);
    return error ? fail(error) : ok(null);
  } catch (e) { return fail(e); }
}

export async function setRequestVote(sb: SupabaseClient, requestId: string, userId: string, on: boolean): Promise<Result<null>> {
  try {
    const { error } = on
      ? await sb.from('song_request_votes').insert([{ request_id: requestId, user_id: userId }])
      : await sb.from('song_request_votes').delete().eq('request_id', requestId).eq('user_id', userId);
    return error ? fail(error) : ok(null);
  } catch (e) { return fail(e); }
}
