/* FLEXA service worker — offline shell (phase 1).
 * - Pages: network only; offline → localized offline page (personal pages are never cached).
 * - Hashed static assets (/_next/static): cache first (they never change).
 * - Never touches API, auth, cross-origin or non-GET requests.
 * Workout/run result queuing arrives with phase 2 (IndexedDB + Background Sync).
 */
const VERSION = "flexa-v1"
const SHELL_CACHE = `${VERSION}-shell`
const STATIC_CACHE = `${VERSION}-static`
const LOCALES = ["uz", "uz-Cyrl", "ru", "en"]
const OFFLINE_PAGES = LOCALES.map((l) => `/${l}/offline`)

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([...OFFLINE_PAGES, "/manifest.webmanifest", "/pwa-icon/192"]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

function localeOf(pathname) {
  const first = pathname.split("/")[1]
  return LOCALES.includes(first) ? first : "uz"
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response
      }),
    )
    return
  }

  if (request.mode === "navigate") {
    // Signed-in pages are personal: never store them on the device (shared phones).
    event.respondWith(
      fetch(request).catch(
        async () => (await caches.match(`/${localeOf(url.pathname)}/offline`)) || Response.error(),
      ),
    )
  }
})
