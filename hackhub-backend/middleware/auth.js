// ============================================================
// HackHub — JWT Auth & Anti-IDOR Middleware
// ============================================================
const jwt = require('jsonwebtoken');
const { get } = require('../db');

const USER_CHECK_TTL_MS = 30 * 1000;
const activeUserCache = new Map();

const SPOOF_QUERY_KEYS = [
  'userId',
  'user_id',
  'participantId',
  'participant_id',
  'accountId',
  'account_id',
  'ownerId',
  'owner_id',
  'uid',
];

const SPOOF_BODY_KEYS = [
  'userId',
  'user_id',
  'participantId',
  'participant_id',
  'accountId',
  'account_id',
  'uid',
];

async function verifyActiveUser(userId) {
  const cached = activeUserCache.get(userId);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.exists;
  }
  const row = await get('SELECT id FROM users WHERE id = ?', [userId]);
  const exists = Boolean(row);
  activeUserCache.set(userId, { exists, expiresAt: now + USER_CHECK_TTL_MS });
  return exists;
}

function preventAccountSpoofing(req, res, next) {
  const selfId = String(req.user?.id || '');
  if (!selfId) {
    return res.status(401).json({ error: 'Access token required.' });
  }

  for (const key of SPOOF_QUERY_KEYS) {
    if (Object.prototype.hasOwnProperty.call(req.query || {}, key)) {
      const val = String(req.query[key] ?? '').trim();
      if (val && val !== selfId) {
        return res.status(403).json({
          error: "Access denied: you cannot view or access another user's account.",
        });
      }
    }
  }

  if (req.body && typeof req.body === 'object') {
    for (const key of SPOOF_BODY_KEYS) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        const val = String(req.body[key] ?? '').trim();
        if (val && val !== selfId) {
          return res.status(403).json({
            error: "Access denied: you cannot modify or impersonate another user's account.",
          });
        }
      }
    }
    if (
      Object.prototype.hasOwnProperty.call(req.body, 'role') &&
      String(req.body.role).trim() !== 'participant'
    ) {
      return res.status(403).json({ error: 'Access denied: cannot escalate account role.' });
    }
  }

  next();
}

async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const uid = parsePositiveInt(decoded?.id);
    if (!uid) {
      return res.status(403).json({ error: 'Invalid or expired token.' });
    }
    const exists = await verifyActiveUser(uid);
    if (!exists) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }
    req.user = { ...decoded, id: uid };
    return preventAccountSpoofing(req, res, next);
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}

function parsePositiveInt(val) {
  const str = String(val ?? '').trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = { authenticateToken, preventAccountSpoofing, parsePositiveInt };
