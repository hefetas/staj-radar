// Uygulama kabuğunu çevrimdışı açar. Önce ağ, olmazsa önbellek: yeni sürüm hemen gelir.
var CACHE = "staj-radar-1";
var SHELL = ["./", "index.html", "app.css", "data.js", "core.js", "app.js", "vendor/supabase.js", "manifest.webmanifest", "icons/180.png", "icons/192.png", "icons/512.png", "gizlilik.html", "kosullar.html"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("staj-radar-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copy); })); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (m) { return m || Response.error(); }); }));
});
