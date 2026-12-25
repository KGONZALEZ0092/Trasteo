// Trasteo · service worker (Trasteo 3.0 en /Trasteo/ y Trasteo clásico en /Trasteo/clasica/).
// · Páginas y archivos de la app: primero la red (así siempre llega la versión nueva) y, sin conexión, la copia
//   guardada. Las librerías y fuentes de otros sitios: primero la copia guardada.
// · Supabase y las funciones del servidor van siempre a la red.
// · Recordatorio diario (periodicsync), igual que antes.
const CACHE = 'trasteo-v3-shell';
const KEEP = [CACHE, 'trasteo-reminder', 'trasteo-songs']; // trasteo-songs: catálogo para leer sin conexión

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add('./').catch(() => null)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Borra la copia de la app anterior (trasteo-shell-v1), que sin conexión volvería a abrir la versión vieja.
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const store = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co') || url.pathname.includes('/functions/')) return;
  if (req.headers.has('range')) return; // audio por trozos: directo a la red
  const scope = new URL(self.registration.scope);
  if (url.origin === scope.origin) {
    event.respondWith(fetch(req).then((res) => store(req, res)).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' })
      .then((hit) => hit || (req.mode === 'navigate' ? caches.match(url.pathname.includes('/clasica/') ? new URL('clasica/', scope).href : scope.href) : undefined))
      .then((hit) => hit || Response.error())));
    return;
  }
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => store(req, res))));
});

// Recordatorio diario (Chrome/Android con la app instalada; el sistema decide cuándo lo ejecuta)
self.addEventListener('periodicsync', (event) => {
  if (event.tag !== 'trasteo-daily-reminder') return;
  event.waitUntil((async () => {
    const cache = await caches.open('trasteo-reminder');
    const res = await cache.match('reminder-config');
    if (!res) return;
    const cfg = await res.json();
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const [hh, mm] = String(cfg.time || '19:00').split(':').map(Number);
    if (!cfg.enabled || cfg.lastShown === today || cfg.practicedDay === today) return;
    if (now.getHours() * 60 + now.getMinutes() < hh * 60 + mm) return;
    await self.registration.showNotification('Trasteo', {
      body: cfg.streak > 1 ? `Llevas ${cfg.streak} días de racha. ¡No la pierdas! 🔥` : 'Es tu momento de practicar guitarra 🎸',
      icon: cfg.icon || undefined, tag: 'trasteo-daily', renotify: false
    });
    cfg.lastShown = today;
    await cache.put('reminder-config', new Response(JSON.stringify(cfg)));
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
