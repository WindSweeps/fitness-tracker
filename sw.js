'use strict';

// 只缓存应用自身的静态资源。新版本下载完整后再交接，保留当前页面中的草稿。
const prefix = 'form-static-' + self.registration.scope + '-';
const version = prefix + '5';
const resources = [
  './', './index.html', './styles.css', './mobile.css', './data.js', './muscles.js',
  './anatomy.js', './app.js', './manifest.webmanifest', './assets/favicon.svg',
  './motion.js', './motion-lifts.js', './motion-machines.js', './motion-view.js',
  './workout.js', './workout.css', './calendar.js', './calendar.css', './health.js',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png', './assets/icon-1024.png'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(resources.map(url => new Request(url, {cache:'reload'})))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== version) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  if (!resources.includes(url.href)) return;
  event.respondWith((async () => {
    const cached = await caches.match(url.href, {cacheName: version});
    return cached || fetch(event.request);
  })());
});
