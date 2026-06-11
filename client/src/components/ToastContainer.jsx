import React from 'react';

const colors = {
  success: '#4ade80',
  error: '#f87171',
  warn: '#fbbf24',
  info: '#60a5fa',
};

export default function ToastContainer({ notifications }) {
  return (
    <div className="toast-container">
      {notifications.map((n) => (
        <div
          key={n.id}
          className="toast"
          style={{ borderLeft: `4px solid ${colors[n.type] || colors.info}` }}
        >
          {n.message}
        </div>
      ))}
    </div>
  );
}
