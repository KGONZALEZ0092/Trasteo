// Trasteo · Service worker para usar la app sin conexión.
// Guarda la página y las librerías la primera vez que se abren; las canciones favoritas
// se guardan aparte en el propio dispositivo. Súbelo junto a la página (misma carpeta).
const CACHE = 'trasteo-shell-v1';
const SHELL = ['./', './index.html', './trasteo_fix.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Supabase y las llamadas a la API siempre van a la red (los datos se guardan aparte)
  if (url.hostname.endsWith('supabase.co') || url.pathname.includes('/functions/')) return;
  // Páginas: primero la red y, si no hay conexión, la copia guardada
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('./'))));
    return;
  }
  // Librerías, fuentes e iconos: primero la copia guardada
  event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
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
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
