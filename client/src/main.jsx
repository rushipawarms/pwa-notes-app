import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register service worker with update prompt
registerSW({
  onNeedRefresh() {
    if (confirm('New version available! Reload to update?')) {
      window.location.reload();
    }
  },
  onOfflineReady() {
    console.log('[PWA] App is ready to work offline');
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
