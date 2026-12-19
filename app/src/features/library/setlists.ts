// Operaciones de setlists: traslado de createSetlist, toggleSongInSetlist, removeSongFromSetlist,
// moveSongInSetlist y changeSetlistSongTranspose de index.html. Funciones puras: devuelven una lista nueva.
// Diferencia deliberada: los ids se comparan como texto (la app actual mezcla números y textos y a veces
// no encuentra la canción, p. ej. al quitarla de una setlist).
import type { Setlist } from '../../data/localStore';

const same = (a: string | number, b: string | number) => String(a) === String(b);

export function newSetlist(name: string, songIds: (string | number)[] = [], now = Date.now()): Setlist {
  return { id: 'sl-' + now, name, songIds };
}

const update = (list: Setlist[], id: string, fn: (s: Setlist) => Setlist) => list.map((s) => (s.id === id ? fn(s) : s));

export function hasSong(sl: Setlist, songId: string | number): boolean {
  return (sl.songIds || []).some((id) => same(id, songId));
}

/** Añade la canción al final o la quita si ya estaba. */
export function toggleSong(list: Setlist[], setlistId: string, songId: string | number): Setlist[] {
  return update(list, setlistId, (s) => (hasSong(s, songId)
    ? { ...s, songIds: s.songIds.filter((id) => !same(id, songId)) }
    : { ...s, songIds: [...(s.songIds || []), songId] }));
}

export function removeSong(list: Setlist[], setlistId: string, songId: string | number): Setlist[] {
  return update(list, setlistId, (s) => ({ ...s, songIds: (s.songIds || []).filter((id) => !same(id, songId)) }));
}

export function moveSong(list: Setlist[], setlistId: string, songId: string | number, delta: number): Setlist[] {
  return update(list, setlistId, (s) => {
    const ids = [...(s.songIds || [])];
    const i = ids.findIndex((id) => same(id, songId));
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return s;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    return { ...s, songIds: ids };
  });
}

export function songTranspose(sl: Setlist | undefined, songId: string | number): number {
  return (sl?.songMeta?.[String(songId)]?.transpose) || 0;
}

/** Tono de una canción dentro de la setlist, entre −11 y +11; 0 borra la entrada. */
export function changeTranspose(list: Setlist[], setlistId: string, songId: string | number, delta: number): Setlist[] {
  return update(list, setlistId, (s) => {
    const meta = { ...(s.songMeta || {}) };
    const next = Math.max(-11, Math.min(11, songTranspose(s, songId) + delta));
    if (next) meta[String(songId)] = { transpose: next }; else delete meta[String(songId)];
    return { ...s, songMeta: meta };
  });
}

/** Ids de la setlist que existen en el catálogo, en orden. */
export function playableIds(sl: Setlist | undefined, catalogIds: ReadonlySet<string>): (string | number)[] {
  return (sl?.songIds || []).filter((id) => catalogIds.has(String(id)));
}
