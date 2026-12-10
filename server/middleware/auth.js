// Admin authentication: a single shared password (ADMIN_PASSWORD) issues a
// signed, expiring bearer token. No database table or extra dependency needed.
const crypto = require('crypto');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSecret() {
  // AUTH_SECRET is optional; without it the key is derived from the password,
  // so changing ADMIN_PASSWORD also logs everyone out.
  const base = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD;
  if (!base) return null;
  return crypto.createHash('sha256').update(`trekbest-auth:${base}`).digest();
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function isAuthConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

function checkPassword(password) {
  if (!isAuthConfigured() || typeof password !== 'string') return false;
  // Compare hashes so length differences don't leak through timing.
  const a = crypto.createHash('sha256').update(password).digest('hex');
  const b = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex');
  return safeEqual(a, b);
}

function issueToken() {
  const secret = getSecret();
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  return { token: `${payload}.${sign(payload, secret)}`, expiresAt: exp };
}

function verifyToken(token) {
  const secret = getSecret();
  if (!secret || typeof token !== 'string') return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function getBearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

// Blocks the request unless it carries a valid admin token.
function requireAdmin(req, res, next) {
  if (!isAuthConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'Admin login is not configured. Set ADMIN_PASSWORD on the server.'
    });
  }
  const data = verifyToken(getBearer(req));
  if (!data) {
    return res.status(401).json({ success: false, error: 'Login required' });
  }
  req.admin = data;
  next();
}

module.exports = { requireAdmin, checkPassword, issueToken, verifyToken, getBearer, isAuthConfigured };
