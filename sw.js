// Anime takip: sayfayı ve posterleri telefonda saklar.
// Sayfa: kayıtlı hali hemen açılır, tazesi arkadan iner. Yeni sürümü index.html içindeki update() algılar.
const PAGE = 'sayfa-1', PICS = 'poster-1', FONTS = 'font-1', MAX = 700;
let puts = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![PAGE, PICS, FONTS].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

async function page(e) {
  const c = await caches.open(PAGE), key = new URL('./', self.registration.scope).href;
  const net = fetch(key, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
  // update() 'reload' ile sorar: her zaman ağdan
  if (e.request.cache === 'reload' && e.request.mode !== 'navigate') return net;
  const old = await c.match(key);
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return old;
}

async function keep(req, name, max) {
  const c = await caches.open(name), old = await c.match(req.url);
  if (old) return old;
  let r;
  try { r = await fetch(req.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch { return fetch(req); }   // sunucu izin vermiyorsa olağan yoldan, saklamadan
  if (r.ok) {
    c.put(req.url, r.clone()).then(async () => {
      if (max && ++puts % 40 === 0) { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - max))) await c.delete(x); }
    }).catch(() => {});
  }
  return r;
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    const root = new URL('./', self.registration.scope).pathname;
    if (u.pathname === root || u.pathname === root + 'index.html') e.respondWith(page(e));
  } else if (u.hostname.endsWith('.anilist.co') && e.request.destination === 'image') e.respondWith(keep(e.request, PICS, MAX));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(keep(e.request, FONTS));
});
