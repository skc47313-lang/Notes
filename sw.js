/* Notes Bazar service worker – app shell + offline support */
const VER = 'v151';
const SHELL = 'nb-shell';      // index.html, manifest, icons
const STATIC = 'nb-static';    // font-awesome, firebase sdk, fonts
const DATA = 'nb-data';        // lists + opened files (so they open offline)
const FILE_LIMIT = 25;                // max opened files kept offline
const SHELL_FILES = ['./', './index.html', './inter.css?v=2', './fa-all.min.css?v=2', './fa-solid-900.woff2', './fa-regular-400.woff2', './fa-brands-400.woff2', './inter-latin-400-normal.woff2', './inter-latin-600-normal.woff2', './inter-latin-500-normal.woff2', './inter-latin-700-normal.woff2', './inter-latin-800-normal.woff2', './snow.js?v=5', './about.html', './founder.jpg', './manifest.json', './style.css', './extras.css', './app.js', './extras.js', './security.js', './security-config.js', './community.js', './community.css', './bseb-chapters.js', './admin.css', './admin.js', './maintenance.js', './covers.js', './layouts.css', './layouts.js', './dash2.css', './dash2.js', './planner.css', './planner.js', './drive.js', './sources.js', './contrib-admin.js', './contrib-boot.js', './folders-student.js', './concept.js', './resultcard.js', './classic.css', './contrib-user.js', './yt.js', './privacy.html', './terms.html', './dmca.html', './community-guidelines.html', './fx.js', './fx.css', './motion.js', './motion.css', './fx2.js', './plus.js', './plus.css', './fx2.css', './questions.json', './icon-192.png', './icon-512.png'];
const STATIC_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', e => {
  // Save the app shell for offline use. The list of css/js files (with their ?v= numbers) is read from index.html itself,
  // so a newly deployed version is always complete offline. Cache names do NOT change between versions, so nothing saved is lost on update.
  e.waitUntil((async () => {
    const c = await caches.open(SHELL), urls = new Set(SHELL_FILES);
    try {
      const r = await fetch('./index.html', { cache: 'reload' });
      if (r && r.ok) {
        const html = await r.clone().text();
        await c.put('./index.html', r);
        html.replace(/(?:src|href)="([^"]+)"/g, (m, u) => {
          if (!/^(https?:|data:|#|mailto:|\/\/)/.test(u) && /\.(css|js|woff2|json|png|jpe?g|svg|webp)(\?|$)/.test(u)) urls.add(u.startsWith('./') ? u : './' + u);
          return m;
        });
      }
    } catch (err) { }
    await Promise.allSettled([...urls].map(u => c.add(new Request(u, { cache: 'reload' }))));
    // drop old versioned css/js copies that index.html no longer uses
    try {
      const keep = new Set([...urls].map(u => new URL(u, self.registration.scope).href));
      for (const k of await c.keys()) if (/\.(css|js)$/.test(new URL(k.url).pathname) && k.url.indexOf('v=') > -1 && !keep.has(k.url)) await c.delete(k);
    } catch (err) { }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('nb-') && ![SHELL, STATIC, DATA].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });

async function networkFirst(req, cacheName, ms, fallbackKey) {
  const cache = await caches.open(cacheName);
  try {
    const res = await timeout(fetch(req), ms);
    if (res && res.ok) cache.put(fallbackKey || req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(fallbackKey || req, { ignoreSearch: false }) || await cache.match(fallbackKey || req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}
async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}
async function trimFiles(cache) {
  const keys = (await cache.keys()).filter(r => r.url.includes('/notes_bazar_files/'));
  for (let i = 0; i < keys.length - FILE_LIMIT; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 1) the page itself
  if (req.mode === 'navigate' && url.origin === location.origin) {
    const isApp = /\/(index\.html)?$/.test(url.pathname);   // only the app itself is stored as index.html (privacy.html / terms.html keep their own cache entry)
    e.respondWith(networkFirst(req, SHELL, 3500, isApp ? './index.html' : undefined).catch(() => caches.match(isApp ? './index.html' : req).then(r => r || caches.match('./index.html'))));
    return;
  }
  // 2a) own code (css/js). Files with ?v=... are versioned: serve the saved copy at once and refresh it quietly in the background (no waiting on the network at every start)
  if (url.origin === location.origin && /\.(css|js)$/.test(url.pathname) && !url.pathname.endsWith('/sw.js') && url.search.indexOf('v=') > -1) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req.url) || await cache.match(req.url, { ignoreSearch: true });
      const net = fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => { if (res && res.ok) cache.put(req.url, res.clone()); return res; }).catch(() => null);
      e.waitUntil(net);
      return hit || (await net) || Response.error();
    })());
    return;
  }
  // 2a') other own code (css/js): network-first so a new deploy is picked up immediately
  if (url.origin === location.origin && /\.(css|js)$/.test(url.pathname) && !url.pathname.endsWith('/sw.js')) {
    e.respondWith(networkFirst(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }), SHELL, 3500, req.url));   // no-cache: skip the browser's HTTP cache too
    return;
  }
  // 2) own static files (icons, manifest)
  if (url.origin === location.origin) {
    e.respondWith(staleWhileRevalidate(req, SHELL));
    return;
  }
  // 3) CDN assets (font-awesome, firebase sdk, fonts)
  if (STATIC_HOSTS.includes(url.hostname)) {
    e.respondWith(staleWhileRevalidate(req, STATIC));
    return;
  }
  // 4) Firebase Realtime DB (public REST only): list + files
  if (url.hostname.endsWith('firebaseio.com')) {
    if (url.pathname.startsWith('/notes_bazar_files/')) {          // opened files: cache-first
      e.respondWith((async () => {
        const cache = await caches.open(DATA);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) { await cache.put(req, res.clone()); trimFiles(cache); }
        return res;
      })());
      return;
    }
    if (url.pathname.startsWith('/notes_bazar_data') || url.pathname.startsWith('/notes_bazar_stats')) {   // list: network-first
      e.respondWith(networkFirst(req, DATA, 9000).then(r => { (async () => { try { const c = await caches.open(DATA), ks = (await c.keys()).filter(k => !k.url.includes('/notes_bazar_files/')); for (let i = 0; i < ks.length - 60; i++) await c.delete(ks[i]); } catch (x) {} })(); return r; }));
      return;
    }
  }
  // everything else (auth, AI, writes) goes straight to the network
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// Notification tapped: focus the open app (or open it) and go to the page the notification points to
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow ? self.clients.openWindow(target) : null;
  }));
});
