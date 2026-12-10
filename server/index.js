require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Ensure database initializes and seeds
const db = require('./config/db');
const { requireAdmin, checkPassword, issueToken, verifyToken, getBearer, isAuthConfigured } = require('./middleware/auth');
const { loginLimit } = require('./middleware/limits');

const app = express();
const PORT = process.env.PORT || 4000;

// Vercel sits in front of the app; trust its forwarded client IP.
app.set('trust proxy', true);

// CORS: browsers on other websites may only call this API if their origin is listed.
// Same-origin requests (the app itself) don't need CORS and always work.
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:4000',
  'https://trek-best.vercel.app',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean)
]);
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowedOrigins.has(origin))
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static assets (logos, images, etc.)
app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));

// Vercel Serverless URL Normalizer: Restore original requested path if rewritten while preserving query parameters
app.use((req, res, next) => {
  if (req.query && req.query.url) {
    const targetUrl = req.query.url;
    const queryParams = new URLSearchParams();
    for (const [key, val] of Object.entries(req.query)) {
      if (key !== 'url') {
        queryParams.append(key, val);
      }
    }
    const qs = queryParams.toString();
    req.url = targetUrl + (qs ? `?${qs}` : '');
  } else if (req.headers['x-matched-path']) {
    req.url = req.headers['x-matched-path'];
  } else if (req.headers['x-forwarded-uri']) {
    req.url = req.headers['x-forwarded-uri'];
  } else if (req.url.startsWith('/api/index.js')) {
    req.url = req.url.replace('/api/index.js', '') || '/';
  }
  next();
});

// API Health Check
app.get(['/api/health', '/health'], (req, res) => {
  res.json({
    status: 'ok',
    message: 'TrekBest API Server is active!',
    timestamp: new Date().toISOString()
  });
});

// Admin login: exchange ADMIN_PASSWORD for a signed 7-day token.
app.post(['/api/auth/login', '/auth/login'], loginLimit, (req, res) => {
  if (!isAuthConfigured()) {
    return res.status(503).json({ success: false, error: 'Admin login is not configured. Set ADMIN_PASSWORD on the server.' });
  }
  if (!checkPassword(req.body?.password)) {
    return res.status(401).json({ success: false, error: 'Wrong password' });
  }
  const { token, expiresAt } = issueToken();
  res.json({ success: true, token, expiresAt });
});

// Lets the client check whether its saved token is still valid.
app.get(['/api/auth/me', '/auth/me'], (req, res) => {
  const data = verifyToken(getBearer(req));
  if (!data) return res.status(401).json({ success: false, error: 'Login required' });
  res.json({ success: true, role: data.role, expiresAt: data.exp });
});

// Database Health & Persistence Status (admin only: reveals infrastructure details)
app.get(['/api/db-status', '/db-status'], requireAdmin, async (req, res) => {
  try {
    const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
    const dbStatus = db.getDbStatus ? await db.getDbStatus() : { status: 'unknown' };
    res.json({
      success: true,
      isVercel,
      ...dbStatus,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Import route handlers
const packageRoutes = require('./routes/packageRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const statsRoutes = require('./routes/statsRoutes');
const contactRoutes = require('./routes/contactRoutes');
const reviewRoutes = require('./routes/reviewRoutes');

// Mount routes on BOTH '/api/...' and root so Vercel rewrites work seamlessly
const mountRoutes = (prefix = '') => {
  app.use(`${prefix}/packages`, packageRoutes);
  app.use(`${prefix}/bookings`, bookingRoutes);
  app.use(`${prefix}/invoices`, invoiceRoutes);
  app.use(`${prefix}/stats`, statsRoutes);
  app.use(`${prefix}/contact`, contactRoutes);
  app.use(`${prefix}/reviews`, reviewRoutes);
};

mountRoutes('/api');
mountRoutes('');

// SMTP Email Health & Verification Route
const { testSmtpConnection, isSmtpConfigured } = require('./config/email');
app.get(['/api/email/status', '/email/status'], requireAdmin, async (req, res) => {
  const configured = isSmtpConfigured();
  if (!configured) {
    return res.json({
      configured: false,
      message: 'SMTP is currently in simulation mode. Add SMTP_USER and SMTP_PASS in .env to send real emails.'
    });
  }
  const result = await testSmtpConnection();
  res.json({ configured: true, ...result });
});

// Any unmatched API route returns JSON 404, never HTML
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: `API route not found: ${req.method} ${req.originalUrl || req.url}` });
});

// Serve React production build if available
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  // Cache rules (on Vercel this Express app serves the static files too):
  // - /assets/* names change on every build, so they can be cached forever.
  // - index.html must always be re-checked, or browsers keep an old page that
  //   points to asset files which no longer exist (blank page after a deploy).
  const NO_CACHE = 'no-cache, must-revalidate';
  app.use(express.static(clientDist, {
    setHeaders: (res, filePath) => {
      const rel = path.relative(clientDist, filePath).split(path.sep).join('/');
      if (rel.startsWith('assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (rel.endsWith('.html')) {
        res.setHeader('Cache-Control', NO_CACHE);
      }
    }
  }));
  // Catch-all route for SPA in Express
  app.use((req, res) => {
    // If request was an API call that somehow reached here, return JSON!
    if (req.url.startsWith('/api') || req.path.startsWith('/api') || req.originalUrl?.startsWith('/api')) {
      return res.status(404).json({ success: false, error: `API endpoint not found: ${req.method} ${req.originalUrl || req.url}` });
    }
    // A missing file (e.g. an old build's /assets/x.js) is a real 404, not the app page;
    // otherwise the browser receives HTML where it expected JS/CSS.
    if (req.path.startsWith('/assets/') || path.extname(req.path)) {
      return res.status(404).type('text/plain').send('Not found');
    }
    res.setHeader('Cache-Control', NO_CACHE);
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global Error Handler for API errors
app.use((err, req, res, next) => {
  console.error('Express Error:', err);
  if (req.url.startsWith('/api') || req.originalUrl?.startsWith('/api')) {
    return res.status(500).json({ success: false, error: err.message || 'Internal Server Error' });
  }
  next(err);
});

// Start Server
if (require.main === module) {
  app.listen(PORT, () => {
    const dbType = (process.env.DB_TYPE || 'postgres').toUpperCase();
    const dbTarget = dbType === 'POSTGRES' 
      ? `PostgreSQL (${process.env.PG_HOST || 'localhost'}:${process.env.PG_PORT || 5432}/${process.env.PG_DATABASE || 'trekbest'})`
      : `SQLite (${process.env.DB_PATH || 'data/trekbest.db'})`;

    console.log('====================================================');
    console.log(`🚀 TrekBest Backend Server running on http://localhost:${PORT}`);
    console.log(`🗄️ Database: ${dbTarget}`);
    console.log('====================================================');
  });
}

module.exports = app;
