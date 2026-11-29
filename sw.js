// offline cache for Kuis Geografi Dunia (202611290347)
const C = 'kgd-202611290347';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const nav = r.mode === 'navigate';
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(nav ? './index.html' : r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(nav ? './index.html' : r, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
