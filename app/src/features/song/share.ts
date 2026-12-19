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
