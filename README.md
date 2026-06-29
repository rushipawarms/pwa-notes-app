# PWA Notes Demo

A full-stack Progressive Web App demonstrating all core PWA features using **React + Node.js + MongoDB**.
Used Workbox.Workbox is a high-level open-source library created by Google that simplifies writing service workers.

---

## 🗂 Project Structure

```
pwa-demo/
├── client/                  # Vite + React frontend
│   └── src/
│       ├── sw.js            # ✅ Service Worker (Workbox)
│       ├── hooks/
│       │   ├── usePWA.js    # PWA feature management
│       │   └── useNotes.js  # Notes CRUD with offline support
│       └── components/
│           ├── PWAPanel.jsx # Debug panel (cache, sync, push)
│           ├── NoteCard.jsx
│           ├── NoteEditor.jsx
│           └── ToastContainer.jsx
├── server/                  # Express + MongoDB backend
│   └── src/
│       ├── index.js         # Entry point
│       ├── models/
│       │   ├── Note.js      # Mongoose schema
│       │   └── Subscription.js
│       └── routes/
│           ├── notes.js     # REST CRUD
│           ├── push.js      # Push notification endpoints
│           └── sync.js      # Background sync batch endpoint
├── generate-vapid-keys.js   # One-time VAPID key generator
└── package.json             # Root monorepo scripts
```

---

## 🚀 Features

| Feature | Where implemented |
|---|---|
| **Service Worker** | `client/src/sw.js` — Workbox strategies, lifecycle events |
| **Cache Storage** | Cache First (static), Network First (API), Stale-While-Revalidate (pages) |
| **Fetch Interception** | SW intercepts POST/PUT/DELETE when offline, returns 202 optimistic response |
| **Offline Support** | Notes created offline are stored optimistically, synced when back online |
| **Push Notifications** | VAPID via `web-push`, subscriptions stored in MongoDB |
| **Background Sync** | IndexedDB queue → `sync` event → `/api/sync/batch` |

---

## ⚙️ Setup

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure environment

```bash
cp server/.env.example server/.env
```

### 3. Generate VAPID keys (for Push Notifications)

```bash
cd server && npm install
cd ..
node generate-vapid-keys.js
```

Copy the output keys into `server/.env`.

### 4. Start MongoDB

```bash
# With mongod installed locally:
mongod

# Or with Docker:
docker run -d -p 27017:27017 --name mongo mongo:latest
```

### 5. Run the app

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

---

## 🧪 Testing PWA Features

### Service Worker + Cache Storage
1. Open the app, click **⚙️ PWA Panel → Cache**
2. Click **Inspect Cache Storage** to see all cached entries by strategy

### Offline Support + Fetch Interception
1. Open DevTools → Network → check **Offline**
2. Create / edit / delete a note
3. The Service Worker intercepts the request and queues it
4. Note shows "⏳ Pending sync" badge

### Background Sync
1. Go offline and make changes
2. Open **⚙️ PWA Panel → Sync** → click **Show Queue**
3. Go back online — sync fires automatically
4. Or click **Force Sync** to trigger manually

### Push Notifications
1. Open **⚙️ PWA Panel → Push**
2. Click **Enable Push** and grant permission
3. Click **Send Test Push** to receive a notification

---

## 📡 API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/notes` | List all notes (cached by SW) |
| POST | `/api/notes` | Create note |
| PUT | `/api/notes/:id` | Update note |
| DELETE | `/api/notes/:id` | Delete note |
| GET | `/api/push/vapid-public-key` | Get VAPID public key |
| POST | `/api/push/subscribe` | Save push subscription |
| POST | `/api/push/unsubscribe` | Remove subscription |
| POST | `/api/push/send` | Broadcast push to all subscribers |
| POST | `/api/sync/batch` | Replay queued offline actions |
| GET | `/api/health` | Health check |

---

## 🛠 Tech Stack

- **React 18** + Vite
- **vite-plugin-pwa** (Workbox under the hood)
- **Node.js** + Express
- **MongoDB** + Mongoose
- **web-push** (VAPID push notifications)
- **IndexedDB** (offline action queue in Service Worker)
