// palmfree service worker: keeps the site and product list usable offline.
// Pages, products.json and lists.json: network first, falling back to the cached copy.
// Everything else (scripts, fonts, photos): cache first.
const CACHE = 'palmfree-v2'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  const networkFirst = req.mode === 'navigate' || /(products|lists)\.json$/.test(new URL(req.url).pathname)
  e.respondWith(networkFirst ? fromNetwork(req) : fromCache(req))
})

async function fromNetwork(req) {
  const cache = await caches.open(CACHE)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone())
    return res
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) ?? Response.error()
  }
}

async function fromCache(req) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}
