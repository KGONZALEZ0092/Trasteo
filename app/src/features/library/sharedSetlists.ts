// Setlists de grupo: traslado de sharedGenCode / sharedSongsPayload / sharedEnsureSongs / sharedApplyRow de Trasteo
// clásico. Un setlist de grupo vive en shared_setlists (mismas columnas y RPC join_shared_setlist que la clásica);
// cada miembro guarda su copia local con sl.shared = { remoteId, code, version }.
import type { Setlist } from '../../data/localStore';
import type { Song } from '../../data/types';
import { bestVotedVersion } from './filterSongs';

export interface SharedItem { id: string | number; title?: string; artist?: string; key?: string; content?: string; transpose?: number }
export interface SharedRow { id: string; code: string; name: string; songs: SharedItem[] | null; version: number; updated_by?: string | null }
export const SHARED_COLS = 'id, code, name, songs, version, updated_by';

export function genCode(rand: (n: number) => Uint32Array = (n) => crypto.getRandomValues(new Uint32Array(n))): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(rand(6), (r) => abc[r % abc.length]).join('');
}
export const cleanCode = (v: string) => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Lo que se envía al grupo: cada canción con título, tono y la letra de su versión (para quien no la tenga). */
export function songsPayload(sl: Setlist, songs: Song[]): SharedItem[] {
  return sl.songIds.map((id) => {
    const song = songs.find((s) => String(s.id) === String(id));
    const transpose = sl.songMeta?.[String(id)]?.transpose || 0;
    if (!song) return { id, transpose };
    const ver = bestVotedVersion(song);
    return { id: song.id, title: song.title, artist: song.artist || '', key: ver?.key || song.key || '', content: ver?.content || song.content || '', transpose };
  });
}

/** Canciones del grupo que este miembro no tiene (sharedEnsureSongs). */
export function groupSongsToAdd(items: SharedItem[], have: (id: string) => boolean): Song[] {
  return items.filter((it) => it && it.id != null && it.content && !have(String(it.id))).map((it) => ({
    id: it.id, slug: '', url: '', title: it.title || 'Canción del grupo', artist: it.artist || '', submittedBy: '', submittedById: null,
    key: it.key || 'C', content: it.content!, tags: ['grupo'],
    versions: [{ id: 'v-1', label: 'Del grupo', key: it.key || 'C', content: it.content!, votes: {} }],
  }));
}

/** Aplica una fila del servidor a la copia local; null si no es más nueva. */
export function applyRow(sl: Setlist, row: SharedRow): Setlist | null {
  if (sl.shared && typeof row.version === 'number' && row.version <= (sl.shared.version || 0)) return null;
  const list = Array.isArray(row.songs) ? row.songs : [];
  const songMeta: Record<string, { transpose: number }> = {};
  list.forEach((x) => { if (x.transpose) songMeta[String(x.id)] = { transpose: x.transpose }; });
  return { ...sl, name: row.name || sl.name, songIds: list.map((x) => x.id), songMeta, shared: { remoteId: row.id, code: row.code, version: row.version || 0 } };
}
