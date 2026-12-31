/* Offline copy of this platform. Registered only after the student downloads it (js/offline.js).
   Internet first, so new questions arrive by themselves; the saved copy when there is no internet or it is too slow. */
const SCOPE = new URL(self.registration.scope), CACHE = 'qdu-offline::' + SCOPE.pathname, SLOW = 3500;
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'], KEEP = /^$|^(js|css|data)\/|^(site\.config\.json|manifest\.webmanifest|icon[\w-]*\.png)$/;
// one saved copy per file, whatever its ?v= is
const rel = (u) => u.pathname.slice(SCOPE.pathname.length).replace(/^index\.html$/, '');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function answer(e, name) {
  const cache = await caches.open(CACHE), key = SCOPE.href + name, saved = await cache.match(key);
  const net = fetch(e.request).then(async (r) => {
    if (r.ok && !r.redirected && r.type === 'basic') await cache.put(key, r.clone()).catch(() => {});
    return r;
  });
  if (!saved) return net;
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise((ok) => setTimeout(() => ok(null), SLOW));
  const r = await Promise.race([net.catch(() => null), slow]);
  return r && r.status < 500 ? r : saved;
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (FONTS.includes(u.hostname)) return e.respondWith(caches.open(CACHE).then((c) => c.match(u.href, { ignoreVary: true })).then((r) => r || fetch(e.request)));
  if (u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname)) return;
  const name = rel(u); if (KEEP.test(name)) e.respondWith(answer(e, name));
});
