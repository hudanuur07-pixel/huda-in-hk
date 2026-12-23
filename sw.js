// Offline cache. When any app file changes, change VERSION so phones pick up the update.
const VERSION = 'v10';
const SHELL = 'huda-shell-' + VERSION;
const OCR = 'huda-ocr-1'; // big receipt-reader files: kept between versions
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/boot.js', 'js/app.js', 'js/core.js', 'js/icons.js', 'js/parse.js', 'js/ui.js', 'js/money.js',
  'js/food.js', 'js/receipts.js', 'js/plan.js', 'js/settings.js', 'js/quick.js',
  'fonts/fraunces.woff2', 'fonts/lexend.woff2', 'fonts/lexend-ext.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/home-icon-2.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('huda-') && k !== SHELL && k !== OCR).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.match('index.html', {cacheName: SHELL}).then(r => r || fetch(e.request)));
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok && u.pathname.includes('/ocr/')) {
      const c = await caches.open(OCR);
      await c.put(e.request, res.clone());
    }
    return res;
  })());
});
