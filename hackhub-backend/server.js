// ============================================================
// HackHub — Express Server (Entry Point)
// ============================================================
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { initSchema, seedData, run, isPostgres } = require('./db');
const { startScheduler } = require('./services/aggregator');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
const PORT = process.env.PORT || 3001;
app.set('trust proxy', 1);

// ============================================================
// MIDDLEWARE
// ============================================================
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files (with short cache)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '1d' }));

// Serve frontend static files
const staticMaxAge = process.env.NODE_ENV === 'production' ? '1h' : 0;
app.use(express.static(path.join(__dirname, '../hackhub-frontend'), { maxAge: staticMaxAge }));

// ============================================================
// API ROUTES
// ============================================================
app.use('/api', apiLimiter);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/hackathons', require('./routes/hackathons'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/bookmarks', require('./routes/bookmarks'));
app.use('/api/certificates', require('./routes/certificates'));
app.use('/api/reports', require('./routes/reports'));

// Contact form route
app.post('/api/contact', async (req, res) => {
  const { name, email, subject, body } = req.body;
  if (!name || !email || !body) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  try {
    await run('INSERT INTO messages (name, email, subject, body) VALUES (?, ?, ?, ?)', [
      name,
      email,
      subject || 'No Subject',
      body,
    ]);
    res.json({ message: "Message received. We'll be in touch." });
  } catch {
    res.status(500).json({ error: 'Failed to save message.' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '3.0.0' });
});

// Catch-all: serve frontend for any non-API route
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../hackhub-frontend/index.html'));
  }
});

// ============================================================
// START SERVER
// ============================================================
async function start() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'replace_with_a_strong_random_secret') {
      throw new Error('JWT_SECRET must be set to a strong secret before starting HackHub.');
    }
    await initSchema();
    await seedData();

    app.listen(PORT, () => {
      console.log('\nHackHub running on http://localhost:' + PORT);
      console.log('API:       http://localhost:' + PORT + '/api');
      console.log('Frontend:  http://localhost:' + PORT);
      console.log('Database:  ' + (isPostgres ? 'Neon PostgreSQL (DATABASE_URL)' : 'Local SQLite (hackhub.db)'));
      console.log('Sources:   Unstop, Devfolio, Devnovate (India) + Devpost, MLH (Global)');
      console.log('Auto-sync: Every 5 hours');
      console.log('Demo user: participant@hackhub.com / participant123\n');
    });

    await startScheduler();
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
