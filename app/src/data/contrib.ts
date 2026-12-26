// Aportaciones al catálogo público: subir canciones y versiones, y votos. Mismas tablas, columnas y
// comprobaciones que la app actual (saveNewSong, syncPublicVote); cada operación devuelve un Result.
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeSongContent, slugifyPublicPath } from '../music';
import { fail, ok, type Result } from './result';
import { mapSongRow } from './songs';
import type { Song, SongRow } from './types';

/** validateSongSubmission de la app actual (antispam): lista de problemas, vacía si se puede publicar. */
export function validateSongSubmission(title: string, artist: string, content: string): string[] {
  const problems: string[] = [];
  const lines = String(content || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const chords = [...String(content).matchAll(/\[([A-G][#b]?[^\]\s]*)\]/g)].map((m) => m[1]);
  const lyricLines = lines.filter((l) => l.replace(/\[[^\]]*\]/g, '').trim().length >= 3);
  const uniqueLines = new Set(lyricLines.map((l) => l.toLowerCase().replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ')));
  const letters = String(content).replace(/\[[^\]]*\]/g, '').replace(/[^a-záéíóúñü]/gi, '');
  if (title.trim().length < 2) problems.push('el título es demasiado corto');
  if (/https?:\/\/|www\./i.test(title + ' ' + artist + ' ' + content)) problems.push('no se permiten enlaces');
  if (lines.length < 4) problems.push('la canción necesita al menos 4 líneas');
  if (new Set(chords).size < 2) problems.push('añade al menos 2 acordes distintos entre corchetes, como [Am] o [G]');
  if (lyricLines.length >= 4 && uniqueLines.size / lyricLines.length < 0.35) problems.push('hay demasiadas líneas repetidas');
  if (letters.length >= 20 && /(.)\1{7,}/i.test(letters)) problems.push('el texto parece de relleno');
  if (/^(.)\1+$/.test(title.replace(/\s/g, ''))) problems.push('el título no parece real');
  return problems;
}

/** buildPublicSongPath de la app actual. */
export function buildPublicSongPath(artist: string, title: string, suffix = ''): string {
  return `${slugifyPublicPath(artist || 'desconocido')}/${slugifyPublicPath(title || 'cancion')}${suffix}`;
}

/** createUniquePublicSongPath: primera dirección libre (hasta 50 intentos). */
export async function createUniquePublicSongPath(sb: SupabaseClient, artist: string, title: string): Promise<Result<{ slug: string; url: string }>> {
  try {
    for (let n = 1; n <= 50; n++) {
      const slug = n === 1 ? buildPublicSongPath(artist, title) : buildPublicSongPath(artist, title, `-${n}`);
      const url = `https://trasteo.app/cancion/${slug}/`;
      const { data, error } = await sb.from('songs').select('id').eq('url', url).maybeSingle();
      if (error && error.code !== 'PGRST116') return fail(error);
      if (!data) return ok({ slug, url });
    }
    return fail(new Error('No se pudo generar una URL única para esta canción.'));
  } catch (e) { return fail(e); }
}

export interface NewSong { title: string; artist: string; content: string; submittedBy: string; userId: string | null; now?: Date }

/** Publica una canción nueva en public.songs (como saveNewSong, con el mismo reintento sin submitted_by).
 *  Si la dirección ya la usa una canción que no se ve (oculta o en la papelera), prueba con -2, -3… */
export async function publishSong(sb: SupabaseClient, s: NewSong): Promise<Result<Song>> {
  const path = await createUniquePublicSongPath(sb, s.artist, s.title);
  if (!path.ok) return path;
  const base = path.value.slug;
  const m = base.match(/-(\d+)$/);
  let n = m ? Number(m[1]) : 1;
  const baseCols = 'id, slug, artist, title, url, fetched_at, raw_content, updated_at';
  const isTaken = (e: { code?: string; message?: string } | null) => !!e && e.code === '23505' && /url|slug/i.test(e.message ?? '');
  try {
    let data: unknown = null; let error: { code?: string; message?: string; details?: string } | null = null;
    for (let tries = 0; tries < 20; tries++) {
      const slug = n === 1 ? buildPublicSongPath(s.artist, s.title) : buildPublicSongPath(s.artist, s.title, `-${n}`);
      const baseRow = { slug, artist: s.artist, title: s.title, url: `https://trasteo.app/cancion/${slug}/`, fetched_at: (s.now ?? new Date()).toISOString(), raw_content: normalizeSongContent(s.content) };
      ({ data, error } = await sb.from('songs').insert({ ...baseRow, submitted_by: s.submittedBy, ...(s.userId ? { submitted_by_id: s.userId } : {}) }).select(baseCols + ', submitted_by').single());
      if (error && /submitted_by/i.test(`${error.message || ''} ${error.details || ''}`)) {
        ({ data, error } = await sb.from('songs').insert(baseRow).select(baseCols).single());
        if (data) (data as Record<string, unknown>).submitted_by = s.submittedBy;
      }
      if (!isTaken(error)) break;
      n++;
    }
    if (error || !data) return fail(error ?? new Error('Sin respuesta del servidor'));
    const row = data as unknown as SongRow;
    if (s.userId && !row.submitted_by_id) row.submitted_by_id = s.userId;
    return ok(mapSongRow(row));
  } catch (e) { return fail(e); }
}

export interface NewVersion { songId: string | number; label: string; key: string; content: string; submittedBy: string; userId: string | null }

/** Publica una versión de una canción existente en song_versions; devuelve su id. */
export async function publishVersion(sb: SupabaseClient, v: NewVersion): Promise<Result<string>> {
  try {
    const { data, error } = await sb.from('song_versions').insert({
      song_id: String(v.songId), label: v.label, key: v.key, content: v.content,
      submitted_by: v.submittedBy, ...(v.userId ? { submitted_by_id: v.userId } : {}),
    }).select('id').single();
    if (error || !data) return fail(error ?? new Error('Sin respuesta del servidor'));
    return ok(String((data as { id: string | number }).id));
  } catch (e) { return fail(e); }
}

/** syncPublicVote: voto de la canción (song_votes). 0 lo quita. */
export async function setSongVote(sb: SupabaseClient, userId: string, songId: string | number, delta: number): Promise<Result<null>> {
  try {
    const { error } = !delta
      ? await sb.from('song_votes').delete().eq('song_id', String(songId)).eq('user_id', userId)
      : await sb.from('song_votes').upsert({ song_id: String(songId), user_id: userId, value: delta > 0 ? 1 : -1 }, { onConflict: 'song_id,user_id' });
    return error ? fail(error) : ok(null);
  } catch (e) { return fail(e); }
}

/** Subidas sin cuenta hoy (trasteo_uploads_v1, máximo 3 al día como la app actual). */
export const GUEST_DAILY_UPLOADS = 3;
