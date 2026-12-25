// Filtro y orden de la lista: traslado de renderList() de index.html.
import type { Song, SongVersion } from '../../data/types';
import type { SongStats } from '../../data/localStore';
import { normalizeTextForMatch } from '../../music/text';

export type ListTab = 'all' | 'recent' | 'setlists';

export interface ListFilter {
  query: string;
  favoritesOnly: boolean;
  favorites: ReadonlySet<string>;
  tag: string;
  tab: ListTab;
  stats: Record<string, SongStats>;
}

export interface ListItem {
  song: Song;
  /** La búsqueda solo aparece en la letra (no en título, artista o etiquetas). */
  lyricHit: boolean;
}

export function filterSongs(songs: readonly Song[], f: ListFilter): ListItem[] {
  const query = normalizeTextForMatch(f.query);
  const tag = f.tag.toLowerCase();
  const out: ListItem[] = [];
  for (const song of songs) {
    if (f.favoritesOnly && !f.favorites.has(String(song.id))) continue;
    if (tag && !(song.tags || []).some((tg) => tg.toLowerCase() === tag)) continue;
    if (f.tab === 'recent' && !f.stats[String(song.id)]?.lastOpened) continue;
    if (!query) { out.push({ song, lyricHit: false }); continue; }
    const meta = normalizeTextForMatch(`${song.title} ${song.artist} ${(song.tags || []).join(' ')}`);
    if (meta.includes(query)) { out.push({ song, lyricHit: false }); continue; }
    if (normalizeTextForMatch(song.versions.map((v) => v.content).join(' ')).includes(query)) out.push({ song, lyricHit: true });
  }
  // Orden estable, como Array.prototype.sort en la app actual
  if (query) out.sort((a, b) => Number(a.lyricHit) - Number(b.lyricHit));
  if (f.tab === 'recent') out.sort((a, b) => (f.stats[String(b.song.id)]?.lastOpened || 0) - (f.stats[String(a.song.id)]?.lastOpened || 0));
  return out;
}

/** Etiquetas disponibles (getAllAvailableTags + cleanTagLabel). */
export function availableTags(songs: readonly Song[]): string[] {
  const set = new Set<string>();
  for (const s of songs) for (const tg of s.tags || []) {
    const c = String(tg || '').trim().replace(/^#+/, '').slice(0, 18);
    if (c) set.add(c);
  }
  return [...set];
}

export function versionVoteScore(v: SongVersion | undefined): number {
  if (!v || !v.votes || typeof v.votes !== 'object') return 0;
  return Object.values(v.votes).reduce((acc, val) => acc + (Number(val) || 0), 0);
}

/** getBestVotedVersion: la más votada; a igualdad, la primera. */
export function bestVotedVersion(song: Song): SongVersion {
  let best = song.versions[0]!;
  let bestScore = versionVoteScore(best);
  for (const v of song.versions.slice(1)) {
    const s = versionVoteScore(v);
    if (s > bestScore) { bestScore = s; best = v; }
  }
  return best;
}

/** isSongUnreviewed: aportada por alguien, sin votos públicos y sin revisar por el administrador. */
export function isSongUnreviewed(song: Song): boolean {
  return !!(song && !song.isDemo && !song.reviewed && song.submittedBy && !((song.publicVotes ?? 0) > 0));
}
