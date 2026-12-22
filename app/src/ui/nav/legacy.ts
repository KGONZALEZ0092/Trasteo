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
  'aprende-rhythms', 'aprende-changes', 'aprende-ear', 'aprende-arpeggios', 'mastil', 'perfil', 'ranking-semana', 'componer'];

/** Si la dirección pide algo que solo hace Trasteo clásico, a dónde hay que llevarla (con todos sus parámetros):
 *  pantallas que la v3 aún no tiene (?vista=salto…), enlaces compartidos (?trasteo_share=…), canciones por
 *  dirección (?cancion=…), la vuelta del pago (?pro=…), la app de Play Store (?source=play) y el enlace para
 *  cambiar la contraseña (#…type=recovery). Devuelve null si la v3 se encarga. */
export function classicForwardUrl(search: string, hash: string, classicUrl: string): string | null {
  const q = new URLSearchParams(search);
  const vista = q.get('vista');
  const needs = (vista !== null && vista !== '' && !NATIVE_VIEWS.includes(vista))
    || q.has('trasteo_share') || q.has('cancion') || q.has('pro') || q.get('source') === 'play'
    || /(^|[#&])type=recovery(&|$)/.test(hash);
  return needs ? `${classicUrl}${search}${hash}` : null;
}
