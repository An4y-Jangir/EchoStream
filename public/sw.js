const CACHE_NAME = "echostream-cache-v3";
const STATIC_ASSETS = ["/manifest.webmanifest", "/icon.png", "/apple-touch-icon.png", "/neutral-cover.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Never intercept cross-origin requests (e.g. yt3.googleusercontent.com album art, YouTube, CDNs)
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }

  // Let audio, API, and Next.js HMR/dev requests bypass service worker cache
  if (
    event.request.url.includes("/api/") ||
    event.request.url.includes("/_next/") ||
    event.request.destination === "audio" ||
    event.request.destination === "video" ||
    event.request.method !== "GET"
  ) {
    return;
  }

  // Network-first so updates (UI, volume slider, fixes) always load immediately
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === "navigate") {
            return caches.match("/");
          }
        });
      })
  );
});
