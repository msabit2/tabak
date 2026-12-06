// Tabak servis çalışanı: önce ağ (güncel dosyalar), ağ yoksa son kopya → sunucu kapalıyken de açılır.
const CACHE = 'tabak-v5';
const SHELL = ['./', './index.html', './css/style.css', './js/data.js', './js/fitness.js', './js/planner.js', './js/gemini.js', './js/app.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Gemini vb. dış istekler dokunulmaz
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
// Bildirime dokununca uygulamayı öne getir (iPhone'da bildirimler yalnızca servis çalışanından gösterilebilir)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0]; if (c) { c.navigate && c.navigate('./#/bugun'); return c.focus(); }
    return self.clients.openWindow('./#/bugun');
  }));
});
