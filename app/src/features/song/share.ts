// Compartir canciones y setlists con el mismo formato que la app actual (encodeShareToken / openShareModal):
// un enlace ?trasteo_share=<token> y un código «TRASTEO:<token>». El token es JSON en UTF-8 y base64url.
// El enlace apunta a la app actual, que es la que importa lo compartido.
import type { Song, SongVersion } from '../../data/types';

export function encodeShareToken(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface SharePayload { kind: 'song' | 'setlist'; title: string; subtitle: string; url: string; code: string; text: string }

/** Dirección de la app actual: la v3 vive en <base>/v3/. */
export function legacyAppUrl(base = import.meta.env.BASE_URL, origin = window.location.origin): string {
  return origin + String(base || '/').replace(/v3\/?$/, '');
}

function build(kind: 'song' | 'setlist', title: string, subtitle: string, payload: Record<string, unknown>, appUrl: string): SharePayload {
  const token = encodeShareToken({ kind, ...payload });
  const url = `${appUrl}?trasteo_share=${encodeURIComponent(token)}`;
  const code = `TRASTEO:${token}`;
  return { kind, title, subtitle, url, code, text: `${title}\n${url}\nCódigo: ${code}` };
}

const songItem = (song: Song, v: SongVersion) => ({
  title: song.title, artist: song.artist || 'Desconocido', key: v.key || song.key || 'C', tags: song.tags || [], content: v.content || '',
});

export function shareSong(song: Song, version: SongVersion, appUrl = legacyAppUrl()): SharePayload {
  return build('song', `${song.title} — ${song.artist || ''}`, `${song.title} (${version.key || song.key || 'C'})`, { song: songItem(song, version) }, appUrl);
}

export function shareSetlist(name: string, items: { song: Song; version: SongVersion }[], appUrl = legacyAppUrl()): SharePayload {
  const songs = items.map((i) => songItem(i.song, i.version));
  return build('setlist', `Setlist: ${name}`, `${name} · ${songs.length} canciones`, { setlistName: name, songs }, appUrl);
}

// ---------- Recibir lo compartido (decodeShareToken / processIncomingShareToken de la clásica) ----------
export function decodeShareToken(token: string): Record<string, unknown> | null {
  try {
    let b64 = String(token || '').trim().replace(/^TRASTEO:/i, '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const v = JSON.parse(new TextDecoder().decode(bytes));
    return v && typeof v === 'object' && typeof v.kind === 'string' ? v : null;
  } catch { return null; }
}
export interface SharedSongItem { title?: string; artist?: string; key?: string; tags?: unknown; content?: string }
const norm = (s: unknown) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** La canción del cancionero que es la misma (mismo título y, si lo hay, mismo artista). */
export function findSharedSong(item: SharedSongItem, songs: Song[]): Song | undefined {
  const t = norm(item.title), a = norm(item.artist);
  return songs.find((s) => norm(s.title) === t && (!a || norm(s.artist) === a));
}
export function songFromShared(item: SharedSongItem): Song | null {
  if (!item || !item.title || !item.content) return null;
  const key = item.key || 'C';
  return { id: 'shared-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), slug: '', url: '', title: String(item.title), artist: item.artist || 'Compartida',
    submittedBy: '', submittedById: null, key, content: String(item.content), tags: Array.isArray(item.tags) ? item.tags.slice(0, 6).map(String) : [],
    versions: [{ id: 'v-1', label: 'Compartida', key, content: String(item.content), votes: {} }] };
}
/** Enlace ?cancion=<slug>: la ruta de la canción (slug o la de su dirección) o su id. */
export function songBySlug(slug: string, songs: Song[]): Song | undefined {
  const clean = slug.replace(/^\/+|\/+$/g, '');
  const slugOf = (s: Song) => { try { return s.slug || (s.url ? new URL(s.url).pathname.replace(/^\/+|\/+$/g, '') : ''); } catch { return s.slug || ''; } };
  return clean ? songs.find((s) => slugOf(s) === clean || String(s.id) === clean) : undefined;
}
