import React, { useState } from 'react';
import NoteEditor from './NoteEditor';

export default function NoteCard({ note, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);

  const handleSave = (title, content) => {
    onUpdate(note._id, title, content);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="note-card editing">
        <NoteEditor note={note} onSave={handleSave} onCancel={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div className={`note-card ${note._offline ? 'offline' : ''}`}>
      {note._offline && <span className="offline-badge">⏳ Pending sync</span>}
      <h3 className="note-title">{note.title}</h3>
      <p className="note-content">{note.content}</p>
      <div className="note-footer">
        <span className="note-date">
          {new Date(note.createdAt).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </span>
        <div className="note-actions">
          <button className="icon-btn" onClick={() => setEditing(true)} title="Edit">✏️</button>
          <button className="icon-btn danger" onClick={() => onDelete(note._id)} title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  );
}
