// ============================================================
// HackHub — In-Memory Rate Limiter Middleware
// ============================================================

function createRateLimiter({
  windowMs,
  max,
  message = 'Too many requests. Please try again later.',
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
}) {
  const store = new Map();

  // Periodic cleanup of expired buckets (.unref() won't block process exit)
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) store.delete(k);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (cleanup.unref) cleanup.unref();

  function middleware(req, res, next) {
    const now = Date.now();
    const key = keyGenerator(req);
    let entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const resetSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSec));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSec));
      const msg = typeof message === 'function' ? message(resetSec) : message;
      return res.status(429).json({ error: msg, retryAfterSeconds: resetSec });
    }

    next();
  }

  middleware.reset = (req) => {
    store.delete(keyGenerator(req));
  };

  return middleware;
}

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 8,
  keyGenerator: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = String(req.body?.email || '').trim().toLowerCase();
    return `login:${ip}:${email}`;
  },
  message: (sec) => {
    const mins = Math.ceil(sec / 60);
    return `Too many login attempts. Please wait ${mins} minute${mins === 1 ? '' : 's'} and try again.`;
  },
});

const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 6,
  keyGenerator: (req) => `register:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  message: 'Too many accounts created from this IP. Please try again later.',
});

const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 180,
  keyGenerator: (req) => `api:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  message: 'Rate limit exceeded. Please slow down and try again shortly.',
});

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  keyGenerator: (req) => `contact:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  message: 'Too many contact messages sent. Please try again later.',
});

module.exports = { createRateLimiter, loginLimiter, registerLimiter, apiLimiter, contactLimiter };
