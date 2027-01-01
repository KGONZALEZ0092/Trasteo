// Accesos de las páginas Útiles, Juegos y Tú, y del menú lateral de escritorio.
import type { LegacyView } from './legacy';

/** 'settings' es nativo de la v3; el resto abre la app actual. */
export type NavTarget = LegacyView | 'settings' | 'account' | 'requests';
export interface SheetItem { icon: string; color: string; label: string; sub: string; target: NavTarget }

export const BN_SHEETS: Record<'games' | 'tools' | 'me', { title: string; items: SheetItem[] }> = {
  games: { title: 'Juegos', items: [
    { icon: 'fa-gamepad', color: 'text-emerald-500', label: 'Héroe del Mástil', sub: 'Toca a tiempo con tu guitarra', target: 'mastil' },
    { icon: 'fa-repeat', color: 'text-rose-500', label: 'Eco rítmico', sub: 'Escucha un ritmo y repítelo', target: 'eco' },
    { icon: 'fa-location-crosshairs', color: 'text-amber-400', label: 'Notas del mástil', sub: 'Aprende dónde está cada nota', target: 'notas' },
    { icon: 'fa-hands', color: 'text-sky-400', label: 'Dos manos', sub: 'Grave y agudo a la vez, en dos carriles', target: 'dosmanos' },
    { icon: 'fa-stopwatch', color: 'text-sky-500', label: 'Cambios en un minuto', sub: 'Cambia de acorde lo más rápido que puedas', target: 'aprende-changes' },
    { icon: 'fa-ear-listen', color: 'text-violet-500', label: 'Entrenador de oído', sub: 'Intervalos y acordes', target: 'aprende-ear' },
    { icon: 'fa-guitar', color: 'text-pink-400', label: 'Riffs jugables', sub: 'Toca melodías famosas con tu guitarra', target: 'aprende-riffs' },
  ] },
  tools: { title: 'Herramientas', items: [
    { icon: 'fa-waveform', color: 'text-sky-500', label: 'Afinador', sub: 'Con micrófono y afinaciones alternativas', target: 'afinador' },
    { icon: 'fa-book-open', color: 'text-amber-500', label: 'Diccionario de acordes', sub: 'Acordes y sus formas', target: 'diccionario' },
    { icon: 'fa-stopwatch-20', color: 'text-violet-500', label: 'Metrónomo', sub: 'Tempo, compás y «Tap»', target: 'metronomo' },
    { icon: 'fa-diagram-project', color: 'text-emerald-500', label: 'Mapa de acordes', sub: 'A qué acordes ir desde uno', target: 'mapa-acordes' },
    { icon: 'fa-layer-group', color: 'text-emerald-500', label: 'Escalas y quintas', sub: 'Escalas, círculo de quintas y looper', target: 'escalas' },
    { icon: 'fa-music', color: 'text-rose-500', label: 'Riffs para puntear', sub: 'Melodías famosas con mástil y tablatura', target: 'aprende-riffs' },
    { icon: 'fa-unlock-keyhole', color: 'text-amber-600', label: '¿Qué puedo tocar?', sub: 'Canciones con tus acordes', target: 'tocar' },
    { icon: 'fa-pen-nib', color: 'text-pink-500', label: 'Componer', sub: 'Progresiones y apunta lo que tocas', target: 'componer' },
  ] },
  me: { title: 'Cuenta y perfil', items: [
    { icon: 'fa-trophy', color: 'text-amber-500', label: 'Perfil y ranking', sub: 'Puntos, insignias y récords', target: 'perfil' },
    { icon: 'fa-user', color: 'text-sky-500', label: 'Cuenta', sub: 'Iniciar sesión, favoritos y sincronización', target: 'account' },
    { icon: 'fa-hand-holding-heart', color: 'text-rose-500', label: 'Peticiones', sub: 'Pide o sube canciones', target: 'requests' },
    { icon: 'fa-gear', color: 'text-stone-500', label: 'Ajustes', sub: 'Idioma, tema, tamaño de texto…', target: 'settings' },
  ] },
};
