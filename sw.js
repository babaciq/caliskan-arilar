// v46: Open-source release service worker
const CACHE_NAME = 'arilar-cache-v46';
const STATIC_ASSETS = [
  './manifest.json',
  './css/app.min.css',
  './css/custom.css',
  './js/app.js',
  './icon.png',
  './icon-512.png',
  './img/floor_plan.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : null)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.url.includes('api.php') || e.request.url.includes('api.github.com') || e.request.method !== 'GET') {
    return;
  }

  // Network First for HTML, JS, and CSS so updates apply immediately when online
  const isHtml = e.request.mode === 'navigate' || (e.request.headers.get('accept') && e.request.headers.get('accept').includes('text/html'));
  const isCode = e.request.url.includes('/js/') || e.request.url.includes('/css/') || e.request.url.includes('.js') || e.request.url.includes('.css');

  if (isHtml || isCode) {
    e.respondWith(
      fetch(e.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Cache First with Network fallback for static images and icons
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return (
        cached ||
        fetch(e.request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return response;
        })
      );
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const action = e.action;
  const targetUrl = (e.notification.data && e.notification.data.url) ? e.notification.data.url : './';

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if (action) {
            client.postMessage({ type: 'NOTIFICATION_ACTION', action: action });
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        const fullUrl = action ? `${targetUrl}?notif_action=${encodeURIComponent(action)}` : targetUrl;
        return clients.openWindow(fullUrl);
      }
    })
  );
});

self.addEventListener('push', (e) => {
  let data = { title: '🐝 Çalışkan Arılar', body: 'Yeni bir güncelleme var!' };
  if (e.data) {
    try {
      data = e.data.json();
    } catch (err) {
      data.body = e.data.text();
    }
  }

  const actions = [];
  const titleText = data.title || '';
  if (data.type === 'love' || titleText.includes('Seni') || titleText.includes('Aşk')) {
    actions.push({ action: 'respond_love_heart', title: '💖 Sevgiler!' });
    actions.push({ action: 'respond_love_kiss', title: '💋 Öptüm!' });
  } else if (data.type === 'kudos' || titleText.includes('sevgi') || titleText.includes('Teşekkür')) {
    actions.push({ action: 'kudos_heart', title: '💛 Teşekkür' });
    actions.push({ action: 'kudos_hug', title: '🫂 Sarıl' });
  }

  const options = {
    body: data.body,
    icon: 'icon.png',
    badge: 'icon.png',
    vibrate: [200, 100, 200, 100, 200],
    tag: 'arilar-push-' + Date.now(),
    renotify: true,
    data: {
      url: data.url || './',
      type: data.type || null
    }
  };

  if (actions.length > 0) {
    options.actions = actions;
  }

  e.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});
