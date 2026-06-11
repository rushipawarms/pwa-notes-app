import React, { useState } from 'react';
import { usePWA } from './hooks/usePWA';
import { useNotes } from './hooks/useNotes';
import PWAPanel from './components/PWAPanel';
import NoteCard from './components/NoteCard';
import NoteEditor from './components/NoteEditor';
import ToastContainer from './components/ToastContainer';

export default function App() {
  const pwa = usePWA();
  const { notes, loading, error, pendingCount, createNote, updateNote, deleteNote } =
    useNotes(pwa.addNotification);
  const [showPanel, setShowPanel] = useState(false);

  return (
    <div className="app">
      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="app-header">
        <div className="header-left">
          <h1 className="app-title">📝 PWA Notes</h1>
          <span className={`net-badge ${pwa.isOnline ? 'online' : 'offline'}`}>
            {pwa.isOnline ? '🟢 Online' : '🔴 Offline'}
          </span>
          {pendingCount > 0 && (
            <span className="sync-badge">⏳ {pendingCount} pending</span>
          )}
        </div>
        <button
          className={`panel-toggle ${showPanel ? 'active' : ''}`}
          onClick={() => setShowPanel((v) => !v)}
        >
          ⚙️ PWA Panel
        </button>
      </header>

      <main className="app-main">
        {/* ── Notes ───────────────────────────────────────────────── */}
        <section className="notes-section">
          <NoteEditor onSave={createNote} />

          {loading && <div className="loading">Loading notes…</div>}
          {error && <div className="error-msg">⚠️ {error}</div>}

          {!loading && notes.length === 0 && (
            <div className="empty-notes">
              <div className="empty-icon">📂</div>
              <p>No notes yet. Create your first note above!</p>
              {!pwa.isOnline && (
                <p className="offline-hint">
                  You're offline — notes will sync when you reconnect.
                </p>
              )}
            </div>
          )}

          <div className="notes-grid">
            {notes.map((note) => (
              <NoteCard
                key={note._id}
                note={note}
                onUpdate={updateNote}
                onDelete={deleteNote}
              />
            ))}
          </div>
        </section>

        {/* ── PWA Panel ───────────────────────────────────────────── */}
        {showPanel && (
          <aside className="panel-section">
            <PWAPanel
              swStatus={pwa.swStatus}
              isOnline={pwa.isOnline}
              pushEnabled={pwa.pushEnabled}
              syncQueue={pendingCount}
              cacheInfo={pwa.cacheInfo}
              onSubscribePush={pwa.subscribeToPush}
              onUnsubscribePush={pwa.unsubscribeFromPush}
              onSendTestPush={pwa.sendTestPush}
              onInspectCaches={pwa.inspectCaches}
            />
          </aside>
        )}
      </main>

      {/* ── Offline banner ───────────────────────────────────────── */}
      {!pwa.isOnline && (
        <div className="offline-banner">
          📵 Offline — notes are saved locally and will sync automatically when you're back online.
        </div>
      )}

      <ToastContainer notifications={pwa.notifications} />
    </div>
  );
}
