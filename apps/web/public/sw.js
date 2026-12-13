const CACHE = 'studyflow-public-offline-v1';
const OFFLINE = new Request('/offline.html').url;
const STYLE = new Request('/offline.css').url;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([OFFLINE, STYLE])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('studyflow-public-offline-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const page = await caches.match(OFFLINE, { cacheName: CACHE }).catch(() => undefined);
      return new Response(page ? await page.text() : 'StudyFlow · Sem conexão', {
        headers: {
          'Content-Type': page ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'",
          'Cache-Control': 'no-store',
        },
      });
    }));
  } else if (url.href === STYLE) {
    event.respondWith(fetch(request).catch(async () => await caches.match(STYLE, { cacheName: CACHE }) || Response.error()));
  }
});
