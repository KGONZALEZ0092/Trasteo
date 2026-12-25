// Dirección propia de cada canción (<base>cancion/<artista>/<título>/), para poder enlazarla y que la encuentre Google.
// En la web publicada, cada canción tiene además una página estática con su letra (tools/deploy/build-songs.mjs).
export const appBase = (): string => import.meta.env.BASE_URL || '/';

export function songPath(s: { id: string | number; slug?: string | null }, base = appBase()): string {
  return `${base}cancion/${s.slug ? s.slug : `id-${s.id}`}/`;
}

/** «artista/titulo» si la dirección es la de una canción; null si no. */
export function slugFromPath(pathname: string, base = appBase()): string | null {
  const pre = `${base}cancion/`;
  if (!pathname.startsWith(pre)) return null;
  try { return decodeURIComponent(pathname.slice(pre.length)).replace(/\/+$/, '') || null; } catch { return null; }
}

export function findSongBySlug<T extends { id: string | number; slug?: string | null }>(songs: T[], slug: string): T | undefined {
  const m = /^id-(.+)$/.exec(slug);
  return m ? songs.find((s) => String(s.id) === m[1]) : songs.find((s) => s.slug === slug);
}
