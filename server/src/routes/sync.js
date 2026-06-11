const express = require('express');
const router = express.Router();
const Note = require('../models/Note');

// POST - process a batch of offline-queued actions
router.post('/batch', async (req, res) => {
  const { actions } = req.body; // [{ type: 'CREATE'|'UPDATE'|'DELETE', payload }]

  if (!Array.isArray(actions) || actions.length === 0) {
    return res.status(400).json({ error: 'No actions provided' });
  }

  const results = [];

  for (const action of actions) {
    try {
      switch (action.type) {
        case 'CREATE': {
          const note = new Note({
            title: action.payload.title,
            content: action.payload.content,
            clientId: action.payload.clientId,
          });
          const saved = await note.save();
          results.push({ type: 'CREATE', success: true, data: saved, clientId: action.payload.clientId });
          break;
        }
        case 'UPDATE': {
          const note = await Note.findByIdAndUpdate(
            action.payload._id,
            { title: action.payload.title, content: action.payload.content },
            { new: true }
          );
          results.push({ type: 'UPDATE', success: !!note, data: note });
          break;
        }
        case 'DELETE': {
          await Note.findByIdAndDelete(action.payload._id);
          results.push({ type: 'DELETE', success: true, id: action.payload._id });
          break;
        }
        default:
          results.push({ type: action.type, success: false, error: 'Unknown action type' });
      }
    } catch (err) {
      results.push({ type: action.type, success: false, error: err.message });
    }
  }

  res.json({ synced: results.filter((r) => r.success).length, results });
});

module.exports = router;
