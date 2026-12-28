// Direcciones y nombres de las páginas de acordes (acordes/<acorde>/): «Am» → «a-menor», «F#m7» → «f-sostenido-m7»,
// «Bb» → «b-bemol». Las usan las páginas para buscadores y la app (al entrar por una de ellas abre ese acorde).
const ROOT_ES: Record<string, string> = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const QUALITY_ES: Record<string, string> = {
  '': 'mayor', m: 'menor', '7': 'séptima', m7: 'menor séptima', maj7: 'séptima mayor', '6': 'sexta', m6: 'menor sexta',
  '9': 'novena', m9: 'menor novena', maj9: 'novena mayor', add9: 'con novena añadida', sus2: 'suspendido de segunda',
  sus4: 'suspendido de cuarta', '7sus4': 'séptima suspendido de cuarta', '11': 'oncena', '13': 'trecena',
  '5': 'quinta (power chord)', dim: 'disminuido', dim7: 'séptima disminuida', m7b5: 'semidisminuido', aug: 'aumentado',
};
export function splitChord(chord: string): { root: string; quality: string } {
  const m = /^([A-G][#b]?)(.*)$/.exec(chord.trim());
  return m ? { root: m[1]!, quality: m[2]! } : { root: chord, quality: '' };
}
export function chordSlug(chord: string): string {
  const { root, quality } = splitChord(chord);
  const r = root[0]!.toLowerCase() + (root[1] === '#' ? '-sostenido' : root[1] === 'b' ? '-bemol' : '');
  const q = quality === 'm' ? 'menor' : quality.toLowerCase();
  return q ? `${r}-${q}` : r;
}
/** «Am» → «La menor», «F#7» → «Fa sostenido séptima». */
export function chordNameEs(chord: string): string {
  const { root, quality } = splitChord(chord);
  const r = (ROOT_ES[root[0]!] || root[0]) + (root[1] === '#' ? ' sostenido' : root[1] === 'b' ? ' bemol' : '');
  return `${r} ${QUALITY_ES[quality] ?? quality}`.trim();
}
/** Acorde de una dirección acordes/<slug>/, dentro de la lista dada (null si no está). */
export function chordFromSlug(slug: string, list: string[]): string | null {
  const s = slug.toLowerCase().replace(/\/+$/, '');
  return list.find((c) => chordSlug(c) === s) ?? null;
}

/** Escalas: «la-pentatonica-menor», «do-sostenido-blues»… */
export const SCALE_SLUG: Record<string, string> = { pent_minor: 'pentatonica-menor', pent_major: 'pentatonica-mayor', major: 'mayor', minor: 'menor', blues: 'blues' };
export function scaleSlug(root: string, type: string): string {
  return `${chordNameEs(root).replace(/ mayor$/, '').toLowerCase().replace(/ /g, '-')}-${SCALE_SLUG[type] ?? type}`;
}
