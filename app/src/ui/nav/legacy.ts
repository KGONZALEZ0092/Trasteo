// Puente con la app actual: lo que la v3 aún no tiene se abre en la app actual, directamente en esa pantalla
// (?vista=… en index.html). Ninguna función desaparece mientras se migra.
import { legacyAppUrl } from '../../features/song/share';

export type LegacyView =
  | 'afinador' | 'escalas' | 'mastil' | 'salto' | 'aprende' | 'aprende-changes' | 'aprende-ear'
  | 'perfil' | 'cuenta' | 'tocar' | 'peticiones' | 'componer' | 'diccionario';

export const legacyViewUrl = (v: LegacyView): string => `${legacyAppUrl()}?vista=${v}`;

export function openInLegacy(v: LegacyView): void {
  window.location.assign(legacyViewUrl(v));
}
