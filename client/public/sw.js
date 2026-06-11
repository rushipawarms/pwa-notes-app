// PWA Notes - Custom Service Worker
// Uses workbox injected manifest + custom Push + Background Sync handlers

importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js');

const { precacheAndRoute, cleanupOutdatedCaches } = workbox.precaching;
const { registerRoute } = workbox.routing;
const { CacheFirst, NetworkFirst, StaleWhileRevalidate } = workbox.strategies;
const { ExpirationPlugin } = workbox.expiration;

// ── Precache (injected by vite-plugin-pwa) ─────────────────────────────────
precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

// ── Caching Strategies ─────────────────────────────────────────────────────

// Static assets → Cache First
registerRoute(
  ({ request }) => ['style','script','image','font'].includes(request.destination),
  new CacheFirst({
    cacheName: 'static-assets-v1',
    plugins: [new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 2592000 })],
  })
);

// API GET notes → Network First
registerRoute(
  ({ url, request }) => url.pathname.startsWith('/api/notes') && request.method === 'GET',
  new NetworkFirst({
    cacheName: 'api-notes-v1',
    plugins: [new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 300 })],
    networkTimeoutSeconds: 5,
  })
);

// HTML pages → Stale-While-Revalidate
registerRoute(
  ({ request }) => request.mode === 'navigate',
  new StaleWhileRevalidate({ cacheName: 'pages-v1' })
);

// ── Fetch Interception (offline write mutations) ───────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    url.pathname.startsWith('/api/notes') &&
    ['POST', 'PUT', 'DELETE'].includes(request.method)
  ) {
    event.respondWith(
      fetch(request.clone()).catch(async () => {
        let body = null;
        try { body = await request.clone().json(); } catch {}

        const action = {
          type: request.method === 'POST' ? 'CREATE'
               : request.method === 'PUT' ? 'UPDATE' : 'DELETE',
          payload: body || { _id: url.pathname.split('/').pop() },
          timestamp: Date.now(),
        };

        await queueAction(action);

        try { await self.registration.sync.register('sync-notes'); } catch {}

        return new Response(
          JSON.stringify({ ...action.payload, _offline: true }),
          { status: 202, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );
  }
});

// ── IndexedDB Queue ────────────────────────────────────────────────────────
const DB_NAME = 'pwa-sync-db';
const STORE   = 'offline-queue';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = e => {
      e.target.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror   = e => reject(e.target.error);
  });
}

async function queueAction(action) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).add(action);
    tx.oncomplete = res;
    tx.onerror = e => rej(e.target.error);
  });
}

async function getQueue() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx  = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = e => res(e.target.result);
    req.onerror   = e => rej(e.target.error);
  });
}

async function clearQueue() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = res;
    tx.onerror = e => rej(e.target.error);
  });
}

// ── Background Sync ────────────────────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-notes') event.waitUntil(flushQueue());
});

async function flushQueue() {
  const actions = await getQueue();
  if (!actions.length) return;

  const res = await fetch('/api/sync/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actions }),
  });

  if (res.ok) {
    await clearQueue();
    const clients = await self.clients.matchAll();
    clients.forEach(c => c.postMessage({ type: 'SYNC_COMPLETE', count: actions.length }));
  }
}

// ── Push Notifications ─────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let data = { title: 'PWA Notes', body: 'New update', url: '/' };
  if (event.data) {
    try { data = event.data.json(); } catch { data.body = event.data.text(); }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      data: { url: data.url },
      actions: [
        { action: 'open', title: 'Open App' },
        { action: 'dismiss', title: 'Dismiss' },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      if (clients.length) { clients[0].focus(); clients[0].navigate(event.notification.data?.url || '/'); }
      else self.clients.openWindow(event.notification.data?.url || '/');
    })
  );
});

// ── Messages from app ──────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'GET_QUEUE') {
    getQueue().then(actions => event.source.postMessage({ type: 'QUEUE_DATA', actions }));
  }
});
