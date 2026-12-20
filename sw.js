const cache = "prep-room-shell-v8-5";
const assets = [
  "./",
  "./index.html",
  "./v8.css",
  "./app.mjs",
  "./model.mjs",
  "./pending.mjs",
  "./manifest.webmanifest",
  "./icon.svg",
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(cache).then((c) => c.addAll(assets))),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !assets.some((a) => new URL(a, self.location.href).href === e.request.url)
  )
    return;
  e.respondWith(
    caches
      .open(cache)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
});
