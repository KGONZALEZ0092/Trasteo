// Etiquetas propias de una canción (addTagToCurrentSong de la app actual). Se guardan en
// trasteo_base_song_meta_v1 como { [id]: { tags } }, que la app actual aplica al cargar.
export const cleanTagLabel = (raw: string): string => String(raw || '').trim().replace(/^#+/, '').slice(0, 18);

export function addTag(tags: string[], raw: string): string[] {
  const tag = cleanTagLabel(raw);
  if (!tag || tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return tags;
  return [...tags, tag];
}

export const removeTag = (tags: string[], tag: string): string[] => tags.filter((t) => t !== tag);
