/* Romero’s Tracker Wallets: copia de la aplicación para abrirla sin conexión.
 * - La app (HTML, scripts, estilos, iconos): primero la red; si no hay conexión, la copia guardada.
 * - Librería de Firebase (versión fija): se guarda la primera vez y se reutiliza.
 * - Los datos (saldos, precios, cuentas) NO pasan por aquí: la app guarda los suyos en el navegador.
 */
const CACHE = 'rtw-app-v2';
const SHELL = ['./', './index.html', './account-sync.js', './account-sync.css', './firebase-config.js', './manifest.webmanifest', './favicon-32.png', './icon-192.png', './apple-touch-icon.png'];
const SDK = 'https://www.gstatic.com/firebasejs/';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('rtw-app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: 'no-store' });
    if (res.ok && res.type === 'basic') c.put(req.mode === 'navigate' ? './' : req, res.clone());
    return res;
  } catch (e) {
    const hit = await c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: req.mode === 'navigate' }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (/\.(png|webp|svg|ico)$/.test(url.pathname)) event.respondWith(cacheFirst(req).catch(() => networkFirst(req)));
    else event.respondWith(networkFirst(req));
  } else if (req.url.startsWith(SDK)) {
    event.respondWith(cacheFirst(req));
  }
});
