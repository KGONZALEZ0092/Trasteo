// Utilidades de texto para búsqueda, URLs y títulos. Traslado fiel de index.html.

export function normalizeTextForMatch(str: unknown): string {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyPublicPath(value: unknown): string {
  return (
    String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&/g, ' y ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'desconocido'
  );
}

/** Título sin el nombre del artista pegado al final («Paseo Estopa» → «Paseo»). */
export function displaySongTitle(song: { title?: string | null; artist?: string | null } | null | undefined): string {
  const t0 = String(song?.title ?? '');
  const a = String(song?.artist ?? '').trim();
  if (!a || t0.trim().toLowerCase() === a.toLowerCase()) return t0;
  const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cut = t0.replace(new RegExp('\\s*[-–—·]?\\s*' + esc + '\\s*$', 'i'), '').trim();
  return cut.length >= 2 ? cut : t0;
}
