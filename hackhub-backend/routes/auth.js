// ============================================================
// HackHub — Auth Routes (Async Bcrypt + Rate-Limited)
// ============================================================
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { run, get } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const router = express.Router();

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'participant',
      avatar_url: user.avatar_url,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

router.post(
  '/register',
  registerLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('email').trim().isEmail().withMessage('Valid email required.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const { password, college, bio } = req.body;

    try {
      const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
      if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });

      const passwordHash = await bcrypt.hash(password, 10);
      const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=f8fafc&size=128`;
      const result = await run(
        `INSERT INTO users (name,email,password_hash,role,avatar_url,bio,college) VALUES (?,?,?,?,?,?,?)`,
        [name, email, passwordHash, 'participant', avatarUrl, bio || null, college || null]
      );
      const user = await get(
        'SELECT id,name,email,role,avatar_url,bio,college,github,linkedin,created_at FROM users WHERE id=?',
        [result.lastID]
      );
      res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      res.status(500).json({ error: 'Registration failed.' });
    }
  }
);

router.post(
  '/login',
  loginLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    try {
      const user = await get(
        'SELECT id,name,email,password_hash,role,avatar_url,bio,college,company,github,linkedin,created_at FROM users WHERE email=?',
        [email]
      );
      const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      loginLimiter.reset(req);
      const { password_hash, ...safe } = user;
      res.json({ token: signToken(safe), user: safe });
    } catch (err) {
      res.status(500).json({ error: 'Login failed.' });
    }
  }
);

router.get('/me', authenticateToken, async (req, res) => {
  const user = await get(
    'SELECT id,name,email,role,avatar_url,bio,college,company,github,linkedin,created_at FROM users WHERE id=?',
    [req.user.id]
  );
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user });
});

router.put('/profile', authenticateToken, async (req, res) => {
  const { name, bio, college, company, github, linkedin } = req.body;
  await run(
    `UPDATE users SET name=COALESCE(?,name), bio=COALESCE(?,bio), college=COALESCE(?,college),
     company=COALESCE(?,company), github=COALESCE(?,github), linkedin=COALESCE(?,linkedin) WHERE id=?`,
    [name || null, bio || null, college || null, company || null, github || null, linkedin || null, req.user.id]
  );
  const updated = await get(
    'SELECT id,name,email,role,avatar_url,bio,college,company,github,linkedin FROM users WHERE id=?',
    [req.user.id]
  );
  res.json({ user: updated, token: signToken(updated) });
});

module.exports = router;
