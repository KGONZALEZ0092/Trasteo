// Instalar la app (registerPwaManifest / triggerPwaInstall de la clásica). El aviso del navegador llega una sola vez
// y muy pronto: se guarda al cargar el módulo y la tarjeta de Ajustes lo usa cuando se abre.
type PromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<unknown> };
let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferred = ev as PromptEvent; listeners.forEach((f) => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()); });
}
export const canPromptInstall = () => !!deferred;
export function onInstallChange(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
export async function promptInstall(): Promise<void> {
  const d = deferred; if (!d) return;
  await d.prompt(); try { await d.userChoice; } catch { /* */ }
  deferred = null; listeners.forEach((f) => f());
}
/** Ya abierta como app instalada (no hace falta ofrecer instalarla). */
export function isStandalone(): boolean {
  try { return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true; } catch { return false; }
}
/** iPhone/iPad: Safari no tiene aviso de instalación; se explica cómo hacerlo a mano. */
export function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
