// Copia de las canciones favoritas en el dispositivo, para leerlas sin conexión (gratis para todos).
// Se guarda en la Cache Storage del navegador cada vez que cambian los favoritos con el catálogo cargado,
// y se usa solo si no se puede cargar el catálogo de la red. El service worker conserva esta caché (KEEP en sw.js).
import type { Song } from './types';

export const OFFLINE_SONGS_CACHE = 'trasteo-songs';
const key = () => new URL('__offline-songs.json', location.origin + '/').href;

export async function saveOfflineSongs(songs: Song[]): Promise<void> {
  try {
    if (typeof caches === 'undefined') return;
    const c = await caches.open(OFFLINE_SONGS_CACHE);
    await c.put(key(), new Response(JSON.stringify({ savedAt: Date.now(), songs }), { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* sin espacio o navegador sin Cache Storage */ }
}

export async function readOfflineSongs(): Promise<{ savedAt: number; songs: Song[] } | null> {
  try {
    if (typeof caches === 'undefined') return null;
    const r = await (await caches.open(OFFLINE_SONGS_CACHE)).match(key());
    if (!r) return null;
    const d = (await r.json()) as { savedAt?: number; songs?: Song[] };
    return Array.isArray(d.songs) && d.songs.length > 0 ? { savedAt: Number(d.savedAt) || 0, songs: d.songs } : null;
  } catch { return null; }
}
