// Pantallas con dirección propia (?vista=…), las mismas que tenía Trasteo clásico. La clásica ya está retirada:
// todo se abre en la v3, y sus direcciones antiguas se traducen con aliasLegacyVista.

export type LegacyView =
  | 'afinador' | 'escalas' | 'mastil' | 'salto' | 'eco' | 'dosmanos' | 'notas' | 'aprende' | 'aprende-path' | 'aprende-theory' | 'aprende-rhythms' | 'aprende-changes'
  | 'aprende-ear' | 'aprende-arpeggios' | 'aprende-riffs' | `camino-${number}` | `ritmo-${'salto' | 'mastil'}-${string}`
  | `reto-${'salto' | 'mastil' | 'dosdedos'}-${string}` | 'reto-eco' | 'ranking-semana'
  | 'perfil' | 'cuenta' | 'tocar' | 'peticiones' | 'componer' | 'diccionario' | 'metronomo' | 'mapa-acordes' | 'ajustes' | 'setlists';

// La app registra quién abre cada pantalla (?vista=…) y openView la abre.
let nativeHandler: ((v: LegacyView) => boolean) | null = null;
export function setNativeViews(h: ((v: LegacyView) => boolean) | null): void { nativeHandler = h; }
export function openView(v: LegacyView): void {
  if (!nativeHandler?.(v) && import.meta.env.DEV) console.warn('Trasteo: pantalla sin abrir', v);
}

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
