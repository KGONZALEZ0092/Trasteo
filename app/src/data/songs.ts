// Catálogo público de canciones.
// Mejora sobre la app actual (B2): se descarga por páginas, así que no se corta en 1.000 canciones,
// y las ocultas se filtran también en el servidor. El resultado final es el mismo que el de la app actual.
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeSongContent, rawContentToBracketed } from '../music';
import { fail, ok, type Result } from './result';
import type { Song, SongRow, SongVersionRow } from './types';

export const PAGE_SIZE = 1000;
const SONG_COLS = 'id, slug, artist, title, url, fetched_at, raw_content, updated_at';
// Igual que la app actual: si una columna opcional aún no existe en la base de datos, se prueba sin ella.
const OPTIONAL_COLS = [', submitted_by, submitted_by_id, hidden, reviewed', ', submitted_by, submitted_by_id, hidden', ', submitted_by, submitted_by_id', ', submitted_by', ''];
const isMissingOptionalColumn = (e: { message?: string; details?: string }) => /submitted_by|hidden|reviewed/i.test(`${e.message ?? ''} ${e.details ?? ''}`);

/** Convierte una fila de public.songs en canción (equivale a mapSupabaseSongRow + ensureSongVersions). */
export function mapSongRow(row: SongRow): Song {
  const content = normalizeSongContent(rawContentToBracketed(row.raw_content ?? ''));
  const firstChord = content.match(/\[([^\]]+)\]/)?.[1] ?? 'C';
  return {
    id: row.id,
    slug: row.slug,
    url: row.url,
    title: row.title,
    artist: row.artist,
    submittedBy: row.submitted_by || '',
    submittedById: row.submitted_by_id || null,
    ...(row.reviewed ? { reviewed: true } : {}),
    key: firstChord,
    content,
    tags: [],
    versions: [{ id: 'v-1', label: 'Original', key: firstChord, content, votes: {} }],
  };
}

type Page<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message?: string; details?: string; code?: string } | null }>;

async function fetchAllPages<T>(page: Page<T>, pageSize: number): Promise<{ rows: T[]; error: { message?: string; details?: string; code?: string } | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { rows, error };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return { rows, error: null };
  }
}

/** Todas las filas visibles de public.songs, ordenadas por título. */
export async function fetchSongRows(sb: SupabaseClient, pageSize = PAGE_SIZE): Promise<Result<SongRow[]>> {
  try {
    for (const extra of OPTIONAL_COLS) {
      const withHidden = extra.includes('hidden');
      const { rows, error } = await fetchAllPages<SongRow>((from, to) => {
        let q = sb.from('songs').select(SONG_COLS + extra);
        if (withHidden) q = q.not('hidden', 'is', true);
        return q.order('title', { ascending: true }).order('id', { ascending: true }).range(from, to) as unknown as ReturnType<Page<SongRow>>;
      }, pageSize);
      if (!error) return ok(rows.filter((r) => r.hidden !== true));
      if (!isMissingOptionalColumn(error)) return fail(error);
    }
    return fail(new Error('No se pudo leer public.songs'));
  } catch (e) {
    return fail(e);
  }
}

/** Versiones públicas (song_versions). Para invitados puede no haber permiso: se devuelve el error, no se oculta. */
export async function fetchVersionRows(sb: SupabaseClient, pageSize = PAGE_SIZE): Promise<Result<SongVersionRow[]>> {
  try {
    const { rows, error } = await fetchAllPages<SongVersionRow>(
      (from, to) => sb.from('song_versions').select('id, song_id, label, key, content, submitted_by, submitted_by_id, created_at')
        .eq('hidden', false).order('created_at', { ascending: true }).order('id', { ascending: true }).range(from, to) as unknown as ReturnType<Page<SongVersionRow>>,
      pageSize,
    );
    return error ? fail(error) : ok(rows);
  } catch (e) {
    return fail(e);
  }
}

/** Añade las versiones públicas a sus canciones (equivale a loadPublicVersions). Modifica las canciones recibidas. */
export function attachVersions(songs: Song[], rows: SongVersionRow[]): void {
  const byId = new Map(songs.map((s) => [String(s.id), s]));
  for (const v of rows) {
    const song = byId.get(String(v.song_id));
    if (!song) continue;
    const id = 'sv-' + v.id;
    if (song.versions.some((x) => x.id === id)) continue;
    song.versions.push({
      id,
      label: v.label || `Versión de ${v.submitted_by || 'Anónimo'}`,
      key: v.key || song.key,
      content: normalizeSongContent(rawContentToBracketed(v.content || '')),
      votes: {},
      submittedBy: v.submitted_by || '',
      submittedById: v.submitted_by_id || null,
    });
  }
}

export interface ScoreRow { song_id: number | string; score: number; votes: number }

export async function fetchScoreRows(sb: SupabaseClient, pageSize = PAGE_SIZE): Promise<Result<ScoreRow[]>> {
  try {
    const { rows, error } = await fetchAllPages<ScoreRow>(
      (from, to) => sb.from('song_scores').select('song_id, score, votes').order('song_id', { ascending: true }).range(from, to) as unknown as ReturnType<Page<ScoreRow>>,
      pageSize,
    );
    return error ? fail(error) : ok(rows);
  } catch (e) {
    return fail(e);
  }
}

/** Equivale a loadSongScores: pone publicVotes/publicScore (0 si no hay datos). */
export function attachScores(songs: Song[], rows: ScoreRow[]): void {
  const map = new Map(rows.map((r) => [String(r.song_id), r]));
  for (const s of songs) {
    const r = map.get(String(s.id));
    s.publicVotes = r ? r.votes : 0;
    s.publicScore = r ? r.score : 0;
  }
}

export interface Catalog {
  songs: Song[];
  /** Avisos no bloqueantes (p. ej. sin permiso para ver versiones). */
  warnings: { source: 'versions' | 'scores'; error: NonNullable<Extract<Result<unknown>, { ok: false }>['error']> }[];
}

/** Catálogo completo: canciones + versiones públicas + puntuaciones. Solo falla si no se pueden leer las canciones. */
export async function loadCatalog(sb: SupabaseClient, pageSize = PAGE_SIZE): Promise<Result<Catalog>> {
  const rows = await fetchSongRows(sb, pageSize);
  if (!rows.ok) return rows;
  const songs = rows.value.map(mapSongRow);
  const warnings: Catalog['warnings'] = [];
  const [versions, scores] = await Promise.all([fetchVersionRows(sb, pageSize), fetchScoreRows(sb, pageSize)]);
  if (versions.ok) attachVersions(songs, versions.value); else warnings.push({ source: 'versions', error: versions.error });
  if (scores.ok) attachScores(songs, scores.value); else warnings.push({ source: 'scores', error: scores.error });
  return ok({ songs, warnings });
}

/** Denuncia de una canción (submitReport de la app actual). Se permite sin sesión: reporter_key identifica el dispositivo. */
export interface SongReport { songId: string; versionId: string | null; reason: string; details: string; contact: string; reporterId: string | null; reporterKey: string }
export async function submitSongReport(sb: SupabaseClient, r: SongReport): Promise<Result<void>> {
  try {
    const { error } = await sb.from('song_reports').insert({
      song_id: r.songId,
      version_id: r.versionId && r.versionId.startsWith('sv-') ? r.versionId.slice(3) : null,
      reason: r.reason, details: r.details || null, contact: r.contact || null,
      reporter_id: r.reporterId, reporter_key: r.reporterKey,
    });
    // Igual que la actual: una denuncia repetida del mismo dispositivo cuenta como enviada.
    if (error && !/duplicate|unique/i.test(error.message || '')) return fail(error);
    return ok(undefined);
  } catch (e) { return fail(e); }
}
