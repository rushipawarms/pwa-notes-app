require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const notesRouter = require('./routes/notes');
const pushRouter = require('./routes/push');
const syncRouter = require('./routes/sync');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

// Routes
app.use('/api/notes', notesRouter);
app.use('/api/push', pushRouter);
app.use('/api/sync', syncRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// MongoDB connection
mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/pwa-demo')
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    console.log('Starting server without DB (limited functionality)...');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  });
