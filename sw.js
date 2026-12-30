/* Service worker MCU Tracker: hanya aset statis. API Google Apps Script TIDAK PERNAH di-cache. Naikkan VERSI tiap rilis. */
var VERSI = 'mcu-1.0.14';
var ASET = ['./', './index.html', './verifikasi.html', './manifest.json', './css/style.css?v=1.0.14', './js/config.js?v=1.0.14', './js/ikon.js?v=1.0.14', './js/xlsx.js?v=1.0.14', './js/grafik.js?v=1.0.14', './js/inti.js?v=1.0.14', './js/dass.js?v=1.0.14', './js/halaman.js?v=1.0.14',
  './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-500-normal.woff2', './fonts/inter-latin-600-normal.woff2', './fonts/inter-latin-700-normal.woff2', './fonts/plus-jakarta-sans-latin-600-normal.woff2', './fonts/plus-jakarta-sans-latin-700-normal.woff2',
  './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;           // GAS, Google, dll.: langsung ke jaringan
  if (/\/js\/config\.js/.test(url.pathname)) return;                                    // alamat server selalu terbaru
  if (req.mode === 'navigate') {                                                         // halaman: jaringan dulu, cadangan offline
    e.respondWith(fetch(req).then(function (r) { var c = r.clone(); caches.open(VERSI).then(function (k) { k.put(req, c); }); return r; })
      .catch(function () { return caches.match(req).then(function (r) { return r || caches.match('./index.html'); }); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {                                  // aset: cache dulu, segarkan di latar
    var jar = fetch(req).then(function (r) { if (r && r.ok) { var c = r.clone(); caches.open(VERSI).then(function (k) { k.put(req, c); }); } return r; }).catch(function () { return hit; });
    return hit || jar;
  }));
});
