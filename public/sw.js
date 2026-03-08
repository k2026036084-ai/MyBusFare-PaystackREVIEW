self.addEventListener('install', event => {
  event.waitUntil(caches.open('mybusfare-review-v1').then(cache => cache.addAll(['/', '/assets/styles.css', '/assets/app.js'])));
});
self.addEventListener('fetch', event => {
  event.respondWith(caches.match(event.request).then(response => response || fetch(event.request)));
});
