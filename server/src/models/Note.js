const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    synced: { type: Boolean, default: true },
    clientId: { type: String }, // used to match offline-created notes
  },
  { timestamps: true }
);

module.exports = mongoose.model('Note', noteSchema);
