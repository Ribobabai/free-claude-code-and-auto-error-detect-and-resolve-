const CACHE = "mana-hakku-preview-v1";
const CORE = [
  "./",
  "./index.html",
  "./css/palasa.css",
  "./js/qr.js",
  "./js/store.js",
  "./js/translations.js",
  "./js/i18n.js",
  "./js/ui.js",
  "./js/location.js",
  "./js/welcome.js",
  "./js/command-center.js",
  "./js/vcc-forms.js",
  "./js/phase2-preview.js",
  "./js/offline-queue.js",
  "./js/ambient.js",
  "./js/home.js",
  "./assets/mana-hakku-logo.svg",
  "./assets/favicon.svg",
  "./assets/village-scene.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
      return response;
    }))
  );
});
