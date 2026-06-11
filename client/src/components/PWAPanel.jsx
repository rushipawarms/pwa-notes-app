import React, { useState } from 'react';

export default function PWAPanel({
  swStatus, isOnline, pushEnabled, syncQueue,
  cacheInfo, onSubscribePush, onUnsubscribePush,
  onSendTestPush, onInspectCaches,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const tabs = ['overview', 'cache', 'sync', 'push'];

  return (
    <div className="pwa-panel">
      <div className="panel-header">
        <h2>⚙️ PWA Debug Panel</h2>
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t} className={`tab-btn ${activeTab === t ? 'active' : ''}`}
              onClick={() => setActiveTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-body">

        {activeTab === 'overview' && (
          <div className="tab-content">
            <StatusRow label="Service Worker" value={swStatus} type={swStatus === 'active' ? 'ok' : 'warn'} />
            <StatusRow label="Network" value={isOnline ? 'Online' : 'Offline'} type={isOnline ? 'ok' : 'error'} />
            <StatusRow label="Push Notifications" value={pushEnabled ? 'Subscribed' : 'Not subscribed'} type={pushEnabled ? 'ok' : 'neutral'} />
            <StatusRow label="Pending Sync Actions" value={syncQueue} type={syncQueue > 0 ? 'warn' : 'ok'} />
            <StatusRow label="Cache Stores" value={cacheInfo.length} type={cacheInfo.length > 0 ? 'ok' : 'neutral'} />
            <div className="feature-list">
              {['Service Worker','Cache Storage','Fetch Interception','Offline Support','Push Notifications','Background Sync']
                .map(f => <div key={f} className="feature-badge">✅ {f}</div>)}
            </div>
          </div>
        )}

        {activeTab === 'cache' && (
          <div className="tab-content">
            <p className="tab-desc">Cache First for static assets, Network First for API responses, Stale-While-Revalidate for pages.</p>
            <button className="action-btn" onClick={onInspectCaches}>🔍 Inspect Cache Storage</button>
            {cacheInfo.length === 0 && <div className="empty-msg">No caches found yet — load the app first.</div>}
            {cacheInfo.map((c) => (
              <div key={c.name} className="cache-item">
                <div className="cache-name">{c.name}</div>
                <div className="cache-count">{c.count} entries</div>
                {c.urls.map((u) => (
                  <div key={u} className="cache-url">{new URL(u).pathname}</div>
                ))}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'sync' && (
          <div className="tab-content">
            <p className="tab-desc">
              Write actions made offline are saved to IndexedDB and replayed automatically when you come back online.
              The sync logic runs in React (works in all browsers including Firefox).
            </p>
            <StatusRow label="Pending actions" value={syncQueue} type={syncQueue > 0 ? 'warn' : 'ok'} />
            {syncQueue === 0
              ? <div className="empty-msg">Queue is empty — all actions synced ✓</div>
              : <div className="sync-item">
                  <span className="sync-type create">{syncQueue} action(s) waiting</span>
                  <span className="sync-title">Go online to flush</span>
                </div>
            }
            <div className="push-info" style={{marginTop:10}}>
              <strong>How to test:</strong>
              <ol>
                <li>DevTools → Network → check <strong>Offline</strong></li>
                <li>Create / edit / delete a note</li>
                <li>See "⏳ pending" badge in header</li>
                <li>Uncheck Offline → sync fires automatically</li>
                <li>Check MongoDB Atlas — data is there</li>
              </ol>
            </div>
          </div>
        )}

        {activeTab === 'push' && (
          <div className="tab-content">
            <p className="tab-desc">Push notifications sent via VAPID / web-push. Subscriptions stored in MongoDB.</p>
            <div className="btn-row">
              {!pushEnabled
                ? <button className="action-btn ok" onClick={onSubscribePush}>🔔 Enable Push</button>
                : <>
                    <button className="action-btn warn" onClick={onUnsubscribePush}>🔕 Disable Push</button>
                    <button className="action-btn" onClick={onSendTestPush}>📨 Send Test Push</button>
                  </>
              }
            </div>
            <div className="push-info">
              <strong>How it works:</strong>
              <ol>
                <li>Browser subscribes with VAPID public key</li>
                <li>Subscription saved to MongoDB</li>
                <li>Server sends via <code>web-push</code> library</li>
                <li>SW <code>push</code> event shows notification</li>
              </ol>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function StatusRow({ label, value, type }) {
  const colors = { ok: '#4ade80', warn: '#fbbf24', error: '#f87171', neutral: '#94a3b8' };
  return (
    <div className="status-row">
      <span className="status-label">{label}</span>
      <span className="status-value" style={{ color: colors[type] }}>{String(value)}</span>
    </div>
  );
}
