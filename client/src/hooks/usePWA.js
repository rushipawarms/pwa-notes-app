import { useState, useEffect, useCallback } from 'react';

const API = '/api';

export function usePWA() {
  const [swStatus, setSwStatus] = useState('checking');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [cacheInfo, setCacheInfo] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // ── Online/Offline ────────────────────────────────────────────────────────
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // ── Service Worker ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!('serviceWorker' in navigator)) { setSwStatus('unsupported'); return; }
    navigator.serviceWorker.ready.then(() => setSwStatus('active'));
  }, []);

  // ── Cache inspection ──────────────────────────────────────────────────────
  const inspectCaches = useCallback(async () => {
    if (!('caches' in window)) return;
    const keys = await caches.keys();
    const info = await Promise.all(
      keys.map(async (name) => {
        const cache = await caches.open(name);
        const reqs = await cache.keys();
        return { name, count: reqs.length, urls: reqs.slice(0, 3).map((r) => r.url) };
      })
    );
    setCacheInfo(info);
  }, []);

  useEffect(() => { inspectCaches(); }, [inspectCaches]);

  // ── Push Notifications ────────────────────────────────────────────────────
  const subscribeToPush = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const keyRes = await fetch(`${API}/push/vapid-public-key`);
      const { publicKey } = await keyRes.json();
      if (!publicKey) { addNotification('⚠️ VAPID keys missing on server', 'warn'); return; }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await fetch(`${API}/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      });
      setPushEnabled(true);
      addNotification('🔔 Push notifications enabled', 'success');
    } catch (err) {
      addNotification(`Push subscribe failed: ${err.message}`, 'error');
    }
  }, []);

  const unsubscribeFromPush = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch(`${API}/push/unsubscribe`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setPushEnabled(false);
      addNotification('🔕 Push notifications disabled', 'info');
    } catch (err) {
      addNotification(`Unsubscribe failed: ${err.message}`, 'error');
    }
  }, []);

  const sendTestPush = useCallback(async () => {
    const res = await fetch(`${API}/push/send`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '📝 PWA Notes', body: `Test push at ${new Date().toLocaleTimeString()}`, url: '/' }),
    });
    const data = await res.json();
    addNotification(`Push sent to ${data.sent} subscriber(s)`, 'info');
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) =>
      reg.pushManager.getSubscription().then((sub) => setPushEnabled(!!sub))
    );
  }, []);

  // ── Notifications ─────────────────────────────────────────────────────────
  const addNotification = useCallback((message, type = 'info') => {
    const id = Date.now();
    setNotifications((prev) => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => setNotifications((prev) => prev.filter((n) => n.id !== id)), 4000);
  }, []);

  return {
    swStatus, isOnline, pushEnabled, cacheInfo, notifications,
    inspectCaches, subscribeToPush, unsubscribeFromPush, sendTestPush, addNotification,
  };
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}
