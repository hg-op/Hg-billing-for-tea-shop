// HG Billing service worker: opens instantly and works offline (data itself is kept by Firestore's offline cache).
const VER = 'hgfb-v2';
const SHELL = ['./', 'index.html', 'sync.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VER).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.search.includes('ping=')) return;            // never cache the connection test
  if (u.origin === location.origin) {                                       // our files: fresh from network when it answers within 2.5 s, else the saved copy
    e.respondWith((async () => {
      const c = await caches.open(VER), hit = await c.match(r, { ignoreSearch: true });
      const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; });
      if (!hit) return net;
      return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(() => ok(hit), 2500))]);
    })());
    return;
  }
  if (u.hostname === 'www.gstatic.com' || u.hostname === 'cdnjs.cloudflare.com') {  // versioned libraries: cache forever
    e.respondWith(caches.open(VER).then(async (c) => {
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res;
    }));
  }                                                                          // Firestore / login calls go straight to the network
});
