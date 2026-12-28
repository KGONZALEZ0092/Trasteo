// Países para el perfil y los rankings: código ISO 3166-1 alfa-2, bandera y nombre en el idioma de la app.
const CODES = ('ES AR MX CO CL PE VE UY PY BO EC CR PA GT HN SV NI DO CU PR GQ US CA BR PT AD FR IT DE GB IE NL BE LU CH AT ' +
  'DK SE NO FI IS PL CZ SK HU RO BG GR HR SI RS BA ME MK AL UA MD LT LV EE TR RU MA DZ TN EG IL ZA NG KE JP KR CN TW IN PH ID ' +
  'TH VN MY SG AU NZ').split(' ');
export const COUNTRY_CODES: readonly string[] = CODES;
export const isCountry = (c: unknown): c is string => typeof c === 'string' && /^[A-Z]{2}$/.test(c) && CODES.includes(c);
/** 🇪🇸 a partir de «ES». */
export const flag = (c: string): string => (isCountry(c) ? String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : '');
export function countryName(c: string, lang: string): string {
  try { return new Intl.DisplayNames([lang || 'es'], { type: 'region' }).of(c) || c; } catch { return c; }
}
/** Lista ordenada por nombre en el idioma dado. */
export function countryOptions(lang: string): { code: string; name: string }[] {
  return CODES.map((code) => ({ code, name: countryName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang || 'es'));
}
/** País probable según el idioma del navegador (es-AR → AR); null si no se sabe. */
export function guessCountry(): string | null {
  for (const l of navigator.languages || [navigator.language]) { const m = /-([A-Z]{2})$/i.exec(l || ''); if (m && isCountry(m[1]!.toUpperCase())) return m[1]!.toUpperCase(); }
  return null;
}
