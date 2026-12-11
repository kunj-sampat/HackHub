// ============================================================
// HackHub — Express Server (Entry Point)
// ============================================================
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { body, validationResult } = require('express-validator');
const { initSchema, run, isPostgres } = require('./db');
const { startScheduler } = require('./services/aggregator');
const { authenticateToken } = require('./middleware/auth');
const { apiLimiter, contactLimiter } = require('./middleware/rateLimit');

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

const allowedOrigins = [
  ...(process.env.ALLOWED_ORIGIN || '').split(','),
  process.env.RENDER_EXTERNAL_URL || '',
]
  .map((o) => o.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = (req.headers.origin || '').replace(/\/+$/, '');
    const host = req.get('host');
    const isSameOrigin =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (!origin || isSameOrigin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true });
    }
    return callback(new Error('Origin not allowed by CORS'));
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static frontend files (uploads are served privately through /api/certificates/:id/file)
const staticMaxAge = process.env.NODE_ENV === 'production' ? '1h' : 0;
app.use(express.static(path.join(__dirname, '../hackhub-frontend'), { maxAge: staticMaxAge }));

// ============================================================
// API ROUTES
// ============================================================
app.use('/api', apiLimiter);
app.use('/api/users', authenticateToken, (_req, res) => {
  return res.status(403).json({ error: "Access denied: you cannot view or access other users' accounts." });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/hackathons', require('./routes/hackathons'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/bookmarks', require('./routes/bookmarks'));
app.use('/api/certificates', require('./routes/certificates'));
app.use('/api/reports', require('./routes/reports'));

// Contact form route (validated & rate-limited)
app.post(
  '/api/contact',
  contactLimiter,
  [
    body('name').trim().isLength({ min: 1, max: 80 }).withMessage('Name is required (max 80 chars).'),
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('subject').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Subject too long.'),
    body('body').trim().isLength({ min: 5, max: 2000 }).withMessage('Message must be between 5 and 2000 characters.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }
    const { name, email, subject, body: msgBody } = req.body;
    try {
      await run('INSERT INTO messages (name, email, subject, body) VALUES (?, ?, ?, ?)', [
        name.trim(),
        email.trim().toLowerCase(),
        subject ? subject.trim() : 'No Subject',
        msgBody.trim(),
      ]);
      res.json({ message: "Message received. We'll be in touch." });
    } catch {
      res.status(500).json({ error: 'Failed to save message.' });
    }
  }
);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '3.0.0' });
});

// Safe API error handler (prevents leaking stack traces or CORS internals)
app.use('/api', (err, _req, res, _next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Cross-origin request denied.' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Certificate file must be 2 MB or smaller.' });
  }
  if (err && err.message && err.message.includes('Only JPG')) {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Unexpected server error.' });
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

    app.listen(PORT, () => {
      console.log('\nHackHub running on http://localhost:' + PORT);
      console.log('API:       http://localhost:' + PORT + '/api');
      console.log('Frontend:  http://localhost:' + PORT);
      console.log('Database:  ' + (isPostgres ? 'Neon PostgreSQL (DATABASE_URL)' : 'Local SQLite (hackhub.db)'));
      console.log('Sources:   Unstop, Devfolio, Devnovate (India) + Devpost, MLH (Global)');
      console.log('Auto-sync: Every 5 hours\n');
    });

    await startScheduler();
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
