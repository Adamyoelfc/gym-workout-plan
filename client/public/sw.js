// Permite abrir la app sin conexión. La página se pide siempre primero a la red, así que un
// deploy nuevo se ve al recargar; la copia local solo se usa si la red falla.
// Las rutas /api nunca se guardan aquí.
const CACHE = "plan-coach-shell-v1";
const ROOT = new URL("./", self.location).href;
const API = new URL("api/", ROOT).href;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(savePage());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("plan-coach-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Guarda la página con los archivos que usa y borra los de versiones anteriores.
async function savePage(response) {
  const page = response || await fetch(ROOT, { cache: "no-store" });
  if (!page.ok || page.redirected) return;
  const html = await page.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => new URL(match[1], ROOT).href).filter((url) => url.startsWith(ROOT));
  const cache = await caches.open(CACHE);
  await Promise.all(assets.map(async (url) => { if (!(await cache.match(url))) await cache.add(url); }));
  await cache.put(ROOT, page);
  for (const request of await cache.keys()) if (request.url !== ROOT && !assets.includes(request.url)) await cache.delete(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(ROOT) || request.url.startsWith(API)) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (request.url === ROOT) event.waitUntil(savePage(response.clone()).catch(() => {}));
        return response;
      } catch {
        return (await caches.match(ROOT)) || Response.error();
      }
    })());
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
