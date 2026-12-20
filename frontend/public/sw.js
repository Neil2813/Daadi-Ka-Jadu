const CACHE = "daadi-offline-shell-v1"
const allowed = (url) => url.origin === self.location.origin &&
  (url.pathname === "/" || /^\/(assets|src|node_modules\/\.vite|@vite|@id)\//.test(url.pathname) || url.pathname === "/@react-refresh")

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add("/")).then(() => self.skipWaiting()))
})
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})
self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin) return
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match("/") || Response.error()))
    return
  }
  if (!allowed(url)) return
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(request)
    try {
      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone())
      return response
    } catch { return cached || Response.error() }
  }))
})
self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_SHELL") return
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const urls = (event.data.urls || []).map((value) => new URL(value, self.location.origin)).filter(allowed)
    const results = await Promise.allSettled(urls.map(async (url) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error("Asset unavailable")
      await cache.put(url, response)
    }))
    event.ports[0]?.postMessage({ ok: results.every((r) => r.status === "fulfilled") })
  })())
})
