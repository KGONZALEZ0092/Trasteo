// Uso sin conexión (como la app anterior): el service worker de /Trasteo/sw.js guarda la página y lo que carga.
// Solo en la app publicada en la raíz (VITE_CLASSIC_PATH definido): la vista previa y las pruebas no lo registran.
export const SHELL_CACHE = 'trasteo-v3-shell';

export function registerOffline(): void {
  if (!import.meta.env.VITE_CLASSIC_PATH || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => { /* sin service worker: la app funciona igual con conexión */ });
    // Guarda ya los archivos de esta versión (el service worker aún no controlaba la página en la primera visita).
    if ('caches' in window) {
      const urls = performance.getEntriesByType('resource').map((e) => e.name)
        .filter((u) => u.startsWith(window.location.origin + base) && !u.includes('/clasica/') && !/\.mp3$/.test(u));
      void caches.open(SHELL_CACHE).then((c) => c.addAll([base, ...new Set(urls)])).catch(() => { /* sin espacio o sin conexión */ });
    }
  });
}
