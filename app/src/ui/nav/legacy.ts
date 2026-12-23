// Puente con Trasteo clásico (la app anterior, index.html): lo que la v3 aún no tiene se abre allí, directamente
// en esa pantalla (?vista=…). Ninguna función desaparece mientras se migra.
// · Publicada: la v3 está en /Trasteo/ y la clásica en /Trasteo/clasica/ (VITE_CLASSIC_PATH al compilar).
// · Vista previa y pruebas: la v3 en /Trasteo/v3/ y la clásica en /Trasteo/.
import { legacyAppUrl } from '../../features/song/share';

export type LegacyView =
  | 'afinador' | 'escalas' | 'mastil' | 'salto' | 'eco' | 'dosmanos' | 'aprende' | 'aprende-path' | 'aprende-theory' | 'aprende-rhythms' | 'aprende-changes'
  | 'aprende-ear' | 'aprende-arpeggios' | `camino-${number}` | `ritmo-${'salto' | 'mastil'}-${string}`
  | `reto-${'salto' | 'mastil' | 'dosdedos'}-${string}` | 'reto-eco' | 'ranking-semana'
  | 'perfil' | 'cuenta' | 'tocar' | 'peticiones' | 'componer' | 'diccionario' | 'ajustes' | 'setlists';

/** Dirección de Trasteo clásico. */
export function classicAppUrl(path: string | undefined = import.meta.env.VITE_CLASSIC_PATH, origin = window.location.origin): string {
  return path ? origin + path : legacyAppUrl();
}

export const legacyViewUrl = (v: LegacyView): string => `${classicAppUrl()}?vista=${v}`;

export function openInLegacy(v: LegacyView): void {
  window.location.assign(legacyViewUrl(v));
}

/** Abre una canción en Trasteo clásico (?cancion=id), p. ej. para tocarla con la Banda o el metrónomo. */
export function openSongInLegacy(songId: string | number): void {
  window.location.assign(`${classicAppUrl()}?cancion=${encodeURIComponent(String(songId))}`);
}

// Pantallas que ya existen en la v3: la app registra quién las abre y openView las abre aquí;
// las demás siguen abriéndose en la app actual.
let nativeHandler: ((v: LegacyView) => boolean) | null = null;
export function setNativeViews(h: ((v: LegacyView) => boolean) | null): void { nativeHandler = h; }
export function openView(v: LegacyView): void {
  if (nativeHandler?.(v)) return;
  openInLegacy(v);
}

/** ?vista=… que abre la propia v3. */
export const NATIVE_VIEWS: readonly string[] = ['afinador', 'escalas', 'eco', 'dosmanos', 'diccionario', 'tocar', 'aprende', 'aprende-path', 'aprende-theory',
  'aprende-rhythms', 'aprende-changes', 'aprende-ear', 'aprende-arpeggios', 'mastil', 'perfil', 'ranking-semana', 'componer', 'cuenta', 'ajustes', 'setlists', 'peticiones'];

/** Direcciones de la clásica cuya pantalla en la v3 es otra: el Salto ya no existe (sus ritmos se practican en el
 *  Héroe del Mástil), los retos abren su juego y «camino-N» abre el Camino. Devuelve el ?vista= nativo y, para
 *  «ritmo-…», el ritmo que hay que practicar. */
export function aliasLegacyVista(v: string | null): { vista: string; ritmo?: string } | null {
  if (!v) return null;
  let m = /^ritmo-(?:salto|mastil)-(.+)$/.exec(v);
  if (m) return { vista: 'mastil', ritmo: m[1] };
  if (v === 'salto' || /^reto-(salto|mastil)-/.test(v)) return { vista: 'mastil' };
  if (v === 'reto-eco') return { vista: 'eco' };
  if (/^reto-dosdedos(-|$)/.test(v)) return { vista: 'dosmanos' };
  m = /^camino-\d+$/.exec(v);
  if (m) return { vista: 'aprende-path' };
  return null;
}

/** Si la dirección pide una pantalla que solo tiene Trasteo clásico (?vista=salto…), a dónde llevarla con todos
 *  sus parámetros. Los enlaces compartidos, ?cancion=, la vuelta del pago y el cambio de contraseña ya los atiende la
 *  v3. Devuelve null si la v3 se encarga. */
export function classicForwardUrl(search: string, hash: string, classicUrl: string): string | null {
  const vista = new URLSearchParams(search).get('vista');
  const needs = vista !== null && vista !== '' && !NATIVE_VIEWS.includes(vista);
  return needs ? `${classicUrl}${search}${hash}` : null;
}
