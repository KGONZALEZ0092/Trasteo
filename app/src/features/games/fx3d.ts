// Nivel de efectos 3D de los juegos (Ajustes › Efectos 3D y los ajustes del Héroe del Mástil).
// «flat»: como antes. «soft»: pistas en perspectiva y fichas con volumen. «full»: además botones que se hunden y sacudidas.
import { useEffect, useState } from 'react';

export type Fx3d = 'flat' | 'soft' | 'full';
export const FX3D_KEY = 'trasteo_fx3d';
export const FX3D_OPTIONS: [Fx3d, string][] = [['flat', 'Plano'], ['soft', '3D suave'], ['full', '3D total']];
const EVT = 'trasteo-fx3d';

export function readFx3d(): Fx3d {
  try { const v = localStorage.getItem(FX3D_KEY); return v === 'flat' || v === 'full' ? v : 'soft'; } catch { return 'soft'; }
}
export function writeFx3d(v: Fx3d) {
  try { localStorage.setItem(FX3D_KEY, v); } catch { /* sin espacio */ }
  try { window.dispatchEvent(new CustomEvent(EVT)); } catch { /* sin ventana */ }
}
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
/** Nivel elegido, el nivel que se usa de verdad (plano si el sistema pide menos movimiento) y cómo cambiarlo. */
export function useFx3d(): { level: Fx3d; fx: Fx3d; reduced: boolean; set(v: Fx3d): void } {
  const [level, setLevel] = useState<Fx3d>(readFx3d);
  useEffect(() => {
    const on = () => setLevel(readFx3d());
    window.addEventListener(EVT, on); window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('storage', on); };
  }, []);
  const reduced = prefersReducedMotion();
  return { level, fx: reduced ? 'flat' : level, reduced, set: (v) => { writeFx3d(v); setLevel(v); } };
}
