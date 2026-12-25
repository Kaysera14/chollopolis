/* Lets the game be installed and played offline.
   The page always comes from the network when there is one, so an update shows up at once. Everything
   it loads carries ?v= and never changes, so it is kept. Nothing here needs editing for a release. */
const CACHE = 'chollopolis';
const PAGE = new URL('./', self.location).href;
const isFont = u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u);
const assetsOf = html =>
  [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map(m => new URL(m[1].replace(/&amp;/g, '&'), PAGE).href)
    .filter(u => u.startsWith(PAGE) || u.startsWith('https://fonts.googleapis.com/css'));

// Stores the page with every file it needs, or leaves what there was untouched
async function keep(response) {
  const cache = await caches.open(CACHE),
    wanted = assetsOf(await response.clone().text()),
    missing = [];
  for (const u of wanted) if (!(await cache.match(u))) missing.push(u);
  await Promise.all(missing.map(u => (u.startsWith(PAGE) ? cache.add(u) : cache.add(u).catch(() => {}))));
  await cache.put(PAGE, response);
  // files from versions gone by
  for (const r of await cache.keys())
    if (r.url.startsWith(PAGE) && r.url.includes('?v=') && !wanted.includes(r.url)) await cache.delete(r);
}
const fresh = () => fetch(PAGE, { cache: 'no-cache' });

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(fresh().then(keep));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request } = e,
    { url } = request;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') {
    if (url.split(/[?#]/)[0].replace(/index\.html$/, '') !== PAGE) return;
    e.respondWith(
      fresh().then(
        r => {
          if (r.ok) e.waitUntil(keep(r.clone()).catch(() => {}));
          return r;
        },
        async () => (await caches.match(PAGE)) || Response.error(),
      ),
    );
  } else if (isFont(url) || (url.startsWith(PAGE) && url !== PAGE))
    e.respondWith(
      caches.match(request).then(
        hit =>
          hit ||
          fetch(request).then(r => {
            if (r.ok && (isFont(url) || url.includes('?v='))) {
              const copy = r.clone();
              e.waitUntil(caches.open(CACHE).then(c => c.put(request, copy)));
            }
            return r;
          }),
      ),
    );
});
