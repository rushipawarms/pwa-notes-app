import { useState, useEffect, useCallback, useRef } from 'react';

const API = '/api/notes';
const DB_NAME = 'pwa-sync-db';
const STORE = 'offline-queue';

// ── IndexedDB helpers (used directly in React — no SW dependency) ─────────────
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function enqueue(action) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).add(action);
    tx.oncomplete = res;
    tx.onerror = (e) => rej(e.target.error);
  });
}

async function getQueue() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = (e) => res(e.target.result);
    req.onerror = (e) => rej(e.target.error);
  });
}

async function clearQueue() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = res;
    tx.onerror = (e) => rej(e.target.error);
  });
}

// ── Flush queue to server ─────────────────────────────────────────────────────
async function flushQueue(onSynced) {
  const actions = await getQueue();
  if (!actions.length) return null;

  try {
    const res = await fetch('/api/sync/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actions }),
    });
    if (res.ok) {
      const data = await res.json(); // { synced, results }
      await clearQueue();
      onSynced(actions.length);
      return data.results; // return server-confirmed records
    }
  } catch {
    // Still offline — will retry on next online event
  }
}

// ─────────────────────────────────────────────────────────────────────────────

export function useNotes(addNotification) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);

  // Track optimistic notes so fetchNotes doesn't wipe them out while offline
  const offlineNotes = useRef([]);

  // ── Fetch notes from server ──────────────────────────────────────────────
  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error('Failed to fetch');
      const serverNotes = await res.json();

      // Merge: keep only offline notes not yet confirmed by server
      setNotes((prev) => {
        const offlineOnly = prev.filter((n) => n._offline);
        const serverIds = new Set(serverNotes.map((n) => n._id));
        const serverClientIds = new Set(serverNotes.map((n) => n.clientId).filter(Boolean));
        // Drop offline notes whose data is now on the server (by _id or clientId)
        const stillPending = offlineOnly.filter(
          (n) => !serverIds.has(n._id) && !serverClientIds.has(n.clientId)
        );
        return [...stillPending, ...serverNotes];
      });
      setError(null);
    } catch {
      setError('Could not reach server — showing local data.');
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Initial load ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // ── Online: flush queue then re-fetch ────────────────────────────────────
  useEffect(() => {
    const handleOnline = async () => {
      let syncedCount = 0;
      let serverResults = null;

      serverResults = await flushQueue((count) => {
        syncedCount = count;
        setPendingCount(0);
        offlineNotes.current = [];
      });

      // If we got server-confirmed records back, patch state immediately
      // so the UI updates without waiting for re-fetch
      if (serverResults) {
        setNotes((prev) => {
          let updated = [...prev];
          for (const result of serverResults) {
            if (!result.success) continue;
            if (result.type === 'CREATE' && result.data) {
              // Replace the optimistic offline note with the real DB record
              updated = updated.map((n) =>
                n.clientId === result.clientId ? { ...result.data, _offline: false } : n
              );
            }
            if (result.type === 'UPDATE' && result.data) {
              updated = updated.map((n) =>
                n._id === result.data._id ? { ...result.data, _offline: false } : n
              );
            }
            if (result.type === 'DELETE') {
              updated = updated.filter((n) => n._id !== result.id);
            }
          }
          return updated;
        });
      }

      // Then do a full re-fetch to confirm everything is in sync with DB
      await fetchNotes();

      if (syncedCount > 0) {
        addNotification?.(`✅ Synced ${syncedCount} offline action(s)`, 'success');
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [fetchNotes, addNotification]);

  // ── Check queue on mount (in case there are leftover items) ─────────────
  useEffect(() => {
    getQueue().then((q) => setPendingCount(q.length));
  }, []);

  // ── CREATE ────────────────────────────────────────────────────────────────
  const createNote = useCallback(async (title, content) => {
    const clientId = `offline_${Date.now()}`;
    const optimistic = {
      _id: clientId,
      title,
      content,
      clientId,
      _offline: !navigator.onLine,
      createdAt: new Date().toISOString(),
    };

    setNotes((prev) => [optimistic, ...prev]);

    if (!navigator.onLine) {
      // Save to IndexedDB queue
      await enqueue({ type: 'CREATE', payload: { title, content, clientId }, timestamp: Date.now() });
      setPendingCount((n) => n + 1);
      offlineNotes.current.push(optimistic);
      return optimistic;
    }

    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, clientId }),
      });
      const saved = await res.json();
      setNotes((prev) => prev.map((n) => (n._id === clientId ? saved : n)));
      return saved;
    } catch {
      // Went offline mid-request — queue it
      await enqueue({ type: 'CREATE', payload: { title, content, clientId }, timestamp: Date.now() });
      setPendingCount((n) => n + 1);
      setNotes((prev) => prev.map((n) => (n._id === clientId ? { ...n, _offline: true } : n)));
      return optimistic;
    }
  }, []);

  // ── UPDATE ────────────────────────────────────────────────────────────────
  const updateNote = useCallback(async (id, title, content) => {
    setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, title, content } : n)));

    if (!navigator.onLine) {
      await enqueue({ type: 'UPDATE', payload: { _id: id, title, content }, timestamp: Date.now() });
      setPendingCount((n) => n + 1);
      setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, _offline: true } : n)));
      return;
    }

    try {
      const res = await fetch(`${API}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      const updated = await res.json();
      setNotes((prev) => prev.map((n) => (n._id === id ? { ...updated, _offline: false } : n)));
    } catch {
      await enqueue({ type: 'UPDATE', payload: { _id: id, title, content }, timestamp: Date.now() });
      setPendingCount((n) => n + 1);
      setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, _offline: true } : n)));
    }
  }, []);

  // ── DELETE ────────────────────────────────────────────────────────────────
  const deleteNote = useCallback(async (id) => {
    setNotes((prev) => prev.filter((n) => n._id !== id));

    if (!navigator.onLine) {
      // Only queue server-side deletes (not offline-only notes)
      if (!id.startsWith('offline_')) {
        await enqueue({ type: 'DELETE', payload: { _id: id }, timestamp: Date.now() });
        setPendingCount((n) => n + 1);
      }
      return;
    }

    try {
      await fetch(`${API}/${id}`, { method: 'DELETE' });
    } catch {
      if (!id.startsWith('offline_')) {
        await enqueue({ type: 'DELETE', payload: { _id: id }, timestamp: Date.now() });
        setPendingCount((n) => n + 1);
      }
    }
  }, []);

  return { notes, loading, error, pendingCount, fetchNotes, createNote, updateNote, deleteNote };
}
