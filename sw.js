// CWAI FEED 1.1 Service Worker (OLED Wearable Offline Shell + Live Feed Bypass)
const CACHE_NAME = "cwai-feed-v1.1-pwa-cache";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json"
];

// Bypass patterns for live RSS proxies & AI briefing endpoints so feeds never serve stale errors
const BYPASS_HOSTS = [
  "allorigins.win",
  "rss2json.com",
  "codetabs.com",
  "corsproxy.io",
  "itunes.apple.com",
  "reddit.com",
  "generativelanguage.googleapis.com",
  "openrouter.ai",
  "api.openai.com",
  "api.deepseek.com"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(fetch(req));
    return;
  }

  // Network-first for HTML navigation, Stale-While-Revalidate for fonts/icons/assets
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});