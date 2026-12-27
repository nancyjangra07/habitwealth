require('dotenv').config();
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const { getDb } = require('./db');
const { seedIfNeeded } = require('./db/seed');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const transactionRoutes = require('./routes/transactions');
const habitRoutes = require('./routes/habits');
const goalRoutes = require('./routes/goals');
const wealthRoutes = require('./routes/wealth');
const feedbackRoutes = require('./routes/feedback');
const adminRoutes = require('./routes/admin');

function createApp({ skipSeed = false } = {}) {
  getDb();
  if (!skipSeed) {
    seedIfNeeded();
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (CSP, HSTS in production, anti-sniffing, frame protection)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  if (process.env.CLIENT_ORIGIN) {
    app.use(
      cors({
        origin: process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()),
        credentials: true,
      })
    );
  } else {
    app.use(cors({ origin: true, credentials: true }));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'HabitWealth API', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/habits', habitRoutes);
  app.use('/api/goals', goalRoutes);
  app.use('/api/wealth', wealthRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/admin', adminRoutes);

  // 404 for unknown API paths
  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.originalUrl}` });
  });

  // Serve built React frontend in production
  const distDir = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler
  app.use((err, req, res, _next) => {
    console.error('[HabitWealth Error]', err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    return res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 4000;
  const app = createApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HabitWealth server running on http://0.0.0.0:${PORT}`);
  });
}

module.exports = { createApp };
