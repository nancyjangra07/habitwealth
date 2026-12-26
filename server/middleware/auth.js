const { verifyToken } = require('../utils/crypto');
const { getDb, sanitizeUser } = require('../db');

const COOKIE_NAME = 'hw_session';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }
  return null;
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const payload = verifyToken(token);
  if (!payload || !payload.sub) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }

  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
  }

  db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);
  req.user = sanitizeUser(user);
  req.userId = user.id;
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  return next();
}

// Simple in-memory sliding-window rate limiter for auth endpoints
const buckets = new Map();
function createRateLimiter({ maxRequests = 30, windowMs = 60_000 } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    }
    hits.push(now);
    buckets.set(key, hits);
    return next();
  };
}

module.exports = {
  COOKIE_NAME,
  requireAuth,
  requireAdmin,
  createRateLimiter,
};
