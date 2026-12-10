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
    body('name').trim().isLength({ min: 1, max: 80 }).withMessage('Name must be between 1 and 80 characters.'),
    body('email').trim().isEmail().withMessage('Valid email required.'),
    body('password')
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters.')
      .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
      .withMessage('Password must include at least one letter and one number.'),
    body('college').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('College name too long.'),
    body('bio').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Bio must be under 500 characters.'),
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

router.get('/users/:id', authenticateToken, (_req, res) => {
  return res.status(403).json({ error: "Access denied: you cannot view another user's account." });
});

router.get('/me', authenticateToken, async (req, res) => {
  const user = await get(
    'SELECT id,name,email,role,avatar_url,bio,college,company,github,linkedin,created_at FROM users WHERE id=?',
    [req.user.id]
  );
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user });
});

function sanitizeSocialField(val) {
  if (!val) return null;
  const s = String(val).trim().slice(0, 140);
  if (/^(javascript|data|vbscript):/i.test(s) || /[<>]/.test(s)) {
    return { invalid: true };
  }
  return { value: s };
}

router.put(
  '/profile',
  authenticateToken,
  [
    body('name').optional({ values: 'falsy' }).trim().isLength({ min: 1, max: 80 }).withMessage('Name must be 1–80 characters.'),
    body('bio').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Bio must be under 500 characters.'),
    body('college').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('College must be under 120 characters.'),
    body('company').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Company must be under 120 characters.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const { name, bio, college, company, github, linkedin } = req.body;
    const gh = sanitizeSocialField(github);
    const li = sanitizeSocialField(linkedin);
    if (gh?.invalid || li?.invalid) {
      return res.status(400).json({ error: 'Invalid GitHub or LinkedIn handle/URL.' });
    }

    await run(
      `UPDATE users SET name=COALESCE(?,name), bio=COALESCE(?,bio), college=COALESCE(?,college),
       company=COALESCE(?,company), github=COALESCE(?,github), linkedin=COALESCE(?,linkedin) WHERE id=?`,
      [name?.trim() || null, bio ?? null, college ?? null, company ?? null, gh?.value ?? null, li?.value ?? null, req.user.id]
    );
    const updated = await get(
      'SELECT id,name,email,role,avatar_url,bio,college,company,github,linkedin FROM users WHERE id=?',
      [req.user.id]
    );
    res.json({ user: updated, token: signToken(updated) });
  }
);

router.put(
  '/password',
  authenticateToken,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword')
      .isLength({ min: 8, max: 128 })
      .withMessage('New password must be at least 8 characters.')
      .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
      .withMessage('New password must include at least one letter and one number.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const { currentPassword, newPassword } = req.body;
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must differ from current password.' });
    }

    try {
      const user = await get('SELECT id, password_hash FROM users WHERE id=?', [req.user.id]);
      if (!user) return res.status(404).json({ error: 'User not found.' });

      const valid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });

      const nextHash = await bcrypt.hash(newPassword, 10);
      await run('UPDATE users SET password_hash=? WHERE id=?', [nextHash, req.user.id]);
      res.json({ message: 'Password updated successfully.' });
    } catch {
      res.status(500).json({ error: 'Failed to update password.' });
    }
  }
);

module.exports = router;
