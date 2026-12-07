// Service worker : l'app complète est mise en cache (hors ligne), mais le code est toujours
// redemandé au réseau d'abord : une mise à jour publiée arrive à l'ouverture suivante, sans réinstaller.
const BUILD = '__BUILD__'; // remplacé par le hash du commit au déploiement
const VERSION = 'studyos-' + BUILD;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/domain.js', 'js/logic.js', 'js/theme.js', 'js/ui.js', 'js/update.js', 'js/version.js',
  'js/screens/welcome.js', 'js/screens/home.js', 'js/screens/subjects.js', 'js/screens/session.js', 'js/screens/goals.js',
  'js/screens/reviews.js', 'js/screens/stats.js', 'js/screens/assessments.js', 'js/screens/settings.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'fonts/sora-latin-600-normal.woff2', 'fonts/sora-latin-700-normal.woff2',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2',
  'fonts/bricolage-grotesque-latin-700-normal.woff2', 'fonts/bricolage-grotesque-latin-800-normal.woff2',
  'fonts/dm-sans-latin-400-normal.woff2', 'fonts/dm-sans-latin-500-normal.woff2', 'fonts/dm-sans-latin-600-normal.woff2', 'fonts/dm-sans-latin-700-normal.woff2',
];
const isCode = (u) => u.pathname.endsWith('/') || /\.(html|js|css|webmanifest)$/.test(u.pathname);

self.addEventListener('install', (e) => {
  // cache: 'reload' : on ne précache jamais une copie périmée du cache HTTP
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => c.postMessage({ type: 'activated', build: BUILD }))),
  );
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(req, { cache: 'no-cache' }), // revalide auprès du serveur (304 si inchangé)
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)), // réseau trop lent : on sert la copie locale
    ]);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try { const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res; } catch { return Response.error(); }
}

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  e.respondWith(req.mode === 'navigate' || isCode(url) ? networkFirst(req) : cacheFirst(req));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hash = (e.notification.data && e.notification.data.url) || '#/home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.postMessage({ type: 'nav', hash }); return c.focus(); }
    return self.clients.openWindow('./index.html' + hash);
  }));
});
