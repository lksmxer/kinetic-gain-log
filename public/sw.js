const CACHE_NAME = "kineticlog-__SW_VERSION__";
const PRECACHE_URLS = [
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  /*__PRECACHE_EXTRA__*/
];

function cachePut(event, key, response) {
  if (!response.ok || response.type !== "basic" || response.redirected) return;
  const copy = response.clone();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)).catch(() => {})
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: "reload" }))))
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("kineticlog-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.endsWith("/auth-callback.html") ||
    url.pathname.endsWith("/sw.js") ||
    url.pathname.endsWith("/version.json") ||
    url.pathname.endsWith("/web-bundle.zip")
  ) return;

  const scopeUrl = new URL(self.registration.scope);
  const scopePath = scopeUrl.pathname;
  const shellUrl = new URL("index.html", scopeUrl).href;

  if (
    request.mode === "navigate" &&
    (url.pathname === scopePath || url.pathname === scopePath + "index.html")
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          cachePut(event, shellUrl, response);
          return response;
        })
        .catch(() => caches.match(shellUrl).then((cached) => cached || Response.error()))
    );
    return;
  }

  if (url.pathname.startsWith(scopePath + "assets/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          cachePut(event, request, response);
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        cachePut(event, request, response);
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || Response.error()))
  );
});
