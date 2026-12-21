// Puente con la app actual: lo que la v3 aún no tiene se abre en la app actual, directamente en esa pantalla
// (?vista=… en index.html). Ninguna función desaparece mientras se migra.
import { legacyAppUrl } from '../../features/song/share';

export type LegacyView =
  | 'afinador' | 'escalas' | 'mastil' | 'salto' | 'aprende' | 'aprende-path' | 'aprende-theory' | 'aprende-rhythms' | 'aprende-changes'
  | 'aprende-ear' | 'aprende-arpeggios' | `camino-${number}` | `ritmo-${'salto' | 'mastil'}-${string}`
  | `reto-${'salto' | 'mastil'}-${string}` | 'ranking-semana'
  | 'perfil' | 'cuenta' | 'tocar' | 'peticiones' | 'componer' | 'diccionario';

export const legacyViewUrl = (v: LegacyView): string => `${legacyAppUrl()}?vista=${v}`;

export function openInLegacy(v: LegacyView): void {
  window.location.assign(legacyViewUrl(v));
}

// Pantallas que ya existen en la v3: la app registra quién las abre y openView las abre aquí;
// las demás siguen abriéndose en la app actual.
let nativeHandler: ((v: LegacyView) => boolean) | null = null;
export function setNativeViews(h: ((v: LegacyView) => boolean) | null): void { nativeHandler = h; }
export function openView(v: LegacyView): void {
  if (nativeHandler?.(v)) return;
  openInLegacy(v);
}
