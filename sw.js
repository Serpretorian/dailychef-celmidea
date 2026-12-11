const CACHE = "dailychef-v1.3.2";

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styles.css",
  "./js/app.js",
  "./js/device.js",
  "./js/schema.js",
  "./js/store.js",
  "./js/timer.js",
  "./js/ui.js",
  "./js/views/library.js",
  "./js/views/recipe.js",
  "./js/views/guided.js",
  "./js/views/create.js",
  "./js/views/history.js",
  "./js/views/settings.js",
  "./data/recipes.json",
  "./data/recipes.meta.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Fetch with cache: "reload" so a fresh deployment never precaches a
      // stale asset from the browser's HTTP cache (GitHub Pages sends
      // cache-control: max-age=600).
      await Promise.all(
        ASSETS.map(async (asset) => {
          const request = new Request(new URL(asset, self.location.href).href, {
            cache: "reload",
          });
          const response = await fetch(request);
          if (!response.ok) {
            throw new Error(`No se pudo precachear ${asset} (HTTP ${response.status}).`);
          }
          await cache.put(request, response);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("Recurso no disponible sin conexión.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        });
    }),
  );
});
