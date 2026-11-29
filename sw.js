/* StudyPro service worker — يخلّي الموقع قابل للتثبيت كتطبيق ويفتح حتى لو النت ضعيف.
   مش بنخزّن أي طلبات Firebase/API، بس صفحة التطبيق نفسها والأيقونات. */
/* رقم إصدار التطبيق: غيّره هنا بس (مثلاً 1.1.0 → 1.2.0) وكل الطلاب هيظهرلهم مربع "تحديث الآن" إجباري. */
const APP_VERSION = '1.2.0';
const CACHE = 'studypro-shell-v' + APP_VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;           // Firebase / fonts / etc. → مش بنلمسهم

  if (req.mode === 'navigate') {                         // الصفحة: النت الأول، والكاش لو أوفلاين
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));   // الأيقونات والـ manifest
});

/* ---------------- Push notifications (FCM data messages) ---------------- */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { try { d = { body: e.data.text() }; } catch (__) {} }
  const p = (d && d.data && typeof d.data === 'object') ? d.data : (d || {});
  const n = (d && d.notification) || {};
  const title = p.title || n.title || 'StudyPro';
  e.waitUntil(self.registration.showNotification(title, {
    body: p.body || n.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/favicon.png',
    tag: p.tag || undefined,
    dir: 'rtl',
    lang: 'ar',
    data: { link: p.link || 'index.html' }
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || 'index.html';
  const target = new URL(link, self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = all.find((c) => c.url.split('#')[0] === target.split('#')[0]);
    if (same) { try { await same.focus(); if ('navigate' in same && target.includes('#')) await same.navigate(target); } catch (_) {} return; }
    await clients.openWindow(target);
  })());
});
