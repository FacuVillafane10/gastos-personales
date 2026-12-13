// Service worker: permite instalar la app en el celular y abrirla más
// rápido con lo último que se descargó.
//
// Estrategia:
// - /api/*: nunca se toca (son datos personales y la sesión; van
//   siempre directo al servidor y no se guardan).
// - Páginas: primero la red (siempre lo más nuevo); sin conexión, la
//   última copia de la app.
// - Archivos de la app (/assets/*, íconos) y fuentes: primero la copia
//   guardada (los de /assets/ cambian de nombre en cada versión).
// Al cambiar VERSION se descarta la caché anterior.

const VERSION = "gastos-v1";

const BASE = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/iconos/icono-192.png",
];

const FUENTES = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);

      // Uno por uno: si falta un archivo, el resto se guarda igual.
      await Promise.all(
        BASE.map((ruta) => cache.add(ruta).catch(() => {}))
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const nombre of await caches.keys()) {
        if (nombre !== VERSION) await caches.delete(nombre);
      }

      await self.clients.claim();
    })()
  );
});

const redPrimero = async (request) => {
  const cache = await caches.open(VERSION);

  try {
    const respuesta = await fetch(request);

    // Todas las rutas de la app son el mismo index.html
    if (respuesta.ok) cache.put("/", respuesta.clone());

    return respuesta;
  } catch {
    const guardada = await cache.match("/");

    if (guardada) return guardada;

    return new Response("Sin conexión", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
};

const cachePrimero = async (request) => {
  const cache = await caches.open(VERSION);

  const guardada = await cache.match(request);

  if (guardada) return guardada;

  const respuesta = await fetch(request);

  if (respuesta.ok || respuesta.type === "opaque") {
    cache.put(request, respuesta.clone());
  }

  return respuesta;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) return;

    if (request.mode === "navigate") {
      event.respondWith(redPrimero(request));
      return;
    }

    if (
      url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/iconos/") ||
      url.pathname.startsWith("/portada/") ||
      url.pathname === "/favicon.svg"
    ) {
      event.respondWith(cachePrimero(request));
    }

    // El resto (manifest, sw.js...) va directo a la red.
    return;
  }

  if (FUENTES.includes(url.hostname)) {
    event.respondWith(cachePrimero(request));
  }

  // Cualquier otro origen va directo a la red.
});
