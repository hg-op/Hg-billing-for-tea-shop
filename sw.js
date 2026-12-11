// HG Billing service worker: opens instantly and works offline (data itself is kept by Firestore's offline cache).
// Change VER every time you upload a new version of the files (it clears the phone's old saved copy).
const VER = 'hgfb-v10';
const SHELL = ['./', 'index.html', 'sync.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', (e) => {
  // cache:'reload' = take the files from the server, never from the browser's own (possibly old) copy
  e.waitUntil(caches.open(VER).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.search.includes('ping=')) return;            // never cache the connection test
  if (u.origin === location.origin) {                                       // our files: fresh from network when it answers within 2.5 s, else the saved copy
    e.respondWith((async () => {
      const c = await caches.open(VER), hit = await c.match(r, { ignoreSearch: true });
      const net = fetch(r).then((res) => { if (res && res.ok && res.type === 'basic' && !res.redirected) c.put(r, res.clone()).catch(() => {}); return res; });
      e.waitUntil(net.catch(() => {}));                                     // let the saved copy finish updating even after a slow answer
      if (!hit) return net.catch(async () => (r.mode === 'navigate' && ((await c.match('index.html')) || (await c.match('./')))) || Response.error());
      return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(() => ok(hit), 2500))]);
    })());
    return;
  }
  if (u.hostname === 'www.gstatic.com' || u.hostname === 'cdnjs.cloudflare.com') {  // versioned libraries: cache forever
    e.respondWith(caches.open(VER).then(async (c) => {
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r); if (res.ok) c.put(r, res.clone()).catch(() => {}); return res;
    }));
  }                                                                          // Firestore / login calls go straight to the network
});
