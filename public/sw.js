// Registered as /sw.js?v=<app version>, so each release installs a new worker with its own caches;
// activate deletes every other cache, including those of older releases.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'unknown'
const SHELL = `mtr-${VERSION}-shell`
const ASSETS = `mtr-${VERSION}-assets`
const SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest']
const MAX_ASSETS = 200

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Always from the network: it is how a running copy learns about a new release.
  if (url.pathname === '/version.json') return

  // App shell navigations: fresh from network when online, cached copy when offline.
  if (request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(SHELL).then((c) => c.put('/index.html', copy))
          return res
        })
        .catch(() => caches.match('/index.html')),
    )
    return
  }

  // Versioned assets (hashed JS/CSS) and icons: stale-while-revalidate.
  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSETS)
      const cached = await cache.match(request)
      const network = fetch(request)
        .then((res) => {
          if (res.ok) {
            cache.put(request, res.clone())
            trim(cache)
          }
          return res
        })
        .catch(() => cached)
      return cached || network
    })(),
  )
})

// Bounded growth: hashed bundles accumulate across deploys, so keep only the newest.
async function trim(cache) {
  const keys = await cache.keys()
  if (keys.length <= MAX_ASSETS) return
  await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((k) => cache.delete(k)))
}