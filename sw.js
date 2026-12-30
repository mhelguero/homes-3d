// Lets the page be installed as an app and open without a connection.
// Network first, so updates show up right away; homes already opened are kept for when there is no signal.
const APP = 'homes3d-app-v1';
const SHELL = ['./', 'index.html', 'map.html', 'app.js', 'homes.json', 'three.module.min.js', 'OrbitControls.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('homes3d-app-') && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const box = await caches.open(APP);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.status === 200) e.waitUntil(box.put(req, res.clone()).catch(() => {}));
      return res;
    } catch (err) {
      const hit = await box.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await box.match('./'));
      if (hit) return hit;
      throw err;
    }
  })());
});
