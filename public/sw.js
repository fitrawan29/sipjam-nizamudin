// SIPJAM Native Service Worker for Offline Caching
const CACHE_NAME = 'sipjam-cache-v4';
const STATIC_ASSETS = [
  '/',
  '/favicon.ico',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (typeof caches !== 'undefined') {
    event.waitUntil(
      caches.open(CACHE_NAME)
        .then((cache) => cache.addAll(STATIC_ASSETS))
        .catch((err) => {
          // Pre-caching failure should never block service worker installation or push notifications
          console.warn('[SW] Pre-caching static assets failed (non-fatal):', err);
        })
    );
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
  if (typeof caches !== 'undefined') {
    event.waitUntil(
      caches.keys()
        .then((cacheNames) => {
          return Promise.all(
            cacheNames.map((cacheName) => {
              if (cacheName !== CACHE_NAME) {
                return caches.delete(cacheName);
              }
            })
          );
        })
        .catch((err) => {
          console.warn('[SW] Cache cleanup failed (non-fatal):', err);
        })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;
  if (typeof caches === 'undefined') return;
  if (!event.request.url.startsWith('http')) return;

  let url;
  try {
    url = new URL(event.request.url);
    // Bypass local API requests, same-origin Supabase proxy (/sb/*), and all cross-origin requests (e.g. Supabase DB, external services)
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname === '/sb' ||
      url.pathname.startsWith('/sb/') ||
      url.origin !== self.location.origin
    ) return;
  } catch {
    return;
  }

  // 1. Navigation requests (HTML Document): NETWORK-FIRST with Cache Fallback
  // Guarantees users immediately get fresh HTML and updated chunk references after any deploy
  // without needing manual browser browsing data clearing, while preserving full offline PWA access.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone).catch(() => {});
            }).catch(() => {});
          }
          return response;
        })
        .catch(() => {
          // Offline fallback
          return caches.match(event.request).then((cachedResponse) => {
            return cachedResponse || caches.match('/');
          });
        })
    );
    return;
  }

  // 2. Next.js hashed static assets (_next/static/): CACHE-FIRST
  // Next.js chunks have unique content hashes in their filename; they are immutable and safe to cache aggressively.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone).catch(() => {});
            }).catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. Other local static assets (icons, images, manifest): STALE-WHILE-REVALIDATE
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone).catch(() => {});
          }).catch(() => {});
        }
        return networkResponse;
      }).catch(() => null);

      return cachedResponse || fetchPromise.then((res) => {
        if (res) return res;
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      });
    })
  );
});
