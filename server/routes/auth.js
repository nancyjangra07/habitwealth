const express = require('express');
const { getDb, sanitizeUser, recordCurrentSnapshot } = require('../db');
const { hashPassword, verifyPassword, signToken, verifyToken, TOKEN_TTL_SECONDS } = require('../utils/crypto');
const { COOKIE_NAME, requireAuth, createRateLimiter } = require('../middleware/auth');
const { currentMonthStr, addMonths } = require('../utils/dates');

const router = express.Router();
const authLimiter = createRateLimiter({ maxRequests: 40, windowMs: 60_000 });

const ALLOWED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'];
const ALLOWED_RISK = ['conservative', 'moderate', 'growth'];

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.FORCE_SECURE_COOKIE === 'true',
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  });
}

router.post('/register', authLimiter, (req, res) => {
  const { name, email, password, occupation = '', currency = 'USD', monthlyIncomeTarget = 0, monthlySavingsTarget = 0 } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const safeCurrency = ALLOWED_CURRENCIES.includes(currency) ? currency : 'USD';
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const now = new Date().toISOString();
  const palette = ['#0D6E52', '#0E7490', '#4F46E5', '#D97706', '#7C3AED'];
  const avatarColor = palette[Math.floor(Math.random() * palette.length)];

  const result = db.prepare(`
    INSERT INTO users (
      name, email, password_hash, role, status, occupation, currency,
      monthly_income_target, monthly_savings_target, avatar_color, created_at, last_active_at
    ) VALUES (?, ?, ?, 'user', 'active', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(name).trim().slice(0, 80),
    cleanEmail,
    hashPassword(password),
    String(occupation).trim().slice(0, 80),
    safeCurrency,
    Math.max(0, Number(monthlyIncomeTarget) || 0),
    Math.max(0, Number(monthlySavingsTarget) || 0),
    avatarColor,
    now,
    now
  );

  const userId = Number(result.lastInsertRowid);

  // Give brand new users starter habits & an initial net worth snapshot so onboarding feels welcoming
  const starterHabits = [
    ['Track Daily Expenses', 'budgeting', 'daily', 0, '21:00', '#0E7490'],
    ['Save Daily Spare Cash', 'saving', 'daily', 15, '09:00', '#0D6E52'],
    ['Weekly Budget Review', 'budgeting', 'weekly', 0, '18:00', '#4F46E5'],
  ];
  const insertHabit = db.prepare(`
    INSERT INTO habits (user_id, name, category, frequency, target_amount, reminder_time, reminder_enabled, color, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const h of starterHabits) {
    insertHabit.run(userId, ...h, now);
  }
  recordCurrentSnapshot(db, userId, currentMonthStr());
  // Also ensure prior month baseline exists at 0 for chart continuity
  db.prepare(`
    INSERT OR IGNORE INTO net_worth_snapshots (user_id, month, total_assets, total_liabilities, net_worth, total_savings, total_investments, created_at)
    VALUES (?, ?, 0, 0, 0, 0, 0, ?)
  `).run(userId, addMonths(currentMonthStr(), -1), now);

  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
  const token = signToken({ sub: user.id, role: user.role });
  setSessionCookie(res, token);

  return res.status(201).json({ user, token });
});

router.post('/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ error: 'Please provide both a valid email and password.' });
  }

  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (row.status === 'suspended') {
    return res.status(403).json({ error: 'This account is suspended. Please contact the administrator.' });
  }

  db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  const user = sanitizeUser(row);
  const token = signToken({ sub: user.id, role: user.role });
  setSessionCookie(res, token);

  return res.json({ user, token });
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  return res.json({ message: 'Signed out successfully.' });
});

// Non-failing session check so cold unauthenticated page loads return 200 instead of logging a 401
router.get('/session', (req, res) => {
  const authHeader = req.headers.authorization;
  let token = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.cookies && req.cookies[COOKIE_NAME]) {
    token = req.cookies[COOKIE_NAME];
  }
  if (!token) {
    return res.json({ authenticated: false, user: null });
  }
  const payload = verifyToken(token);
  if (!payload || !payload.sub) {
    return res.json({ authenticated: false, user: null });
  }
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!user || user.status === 'suspended') {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: sanitizeUser(user) });
});

// Forgot-password request endpoint (non-enumerating response; SMTP not configured in Phase 1)
router.post('/forgot-password', authLimiter, (req, res) => {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  return res.json({
    message:
      'If an account matches that email address, password reset instructions have been queued. Because email delivery is disabled in this demo environment, contact support or use the live demo account to explore HabitWealth.',
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req, res) => {
  const {
    name,
    phone,
    occupation,
    currency,
    monthlyIncomeTarget,
    monthlySavingsTarget,
    riskProfile,
    primaryGoal,
    remindersEnabled,
  } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }

  const safeCurrency = ALLOWED_CURRENCIES.includes(currency) ? currency : req.user.currency;
  const safeRisk = ALLOWED_RISK.includes(riskProfile) ? riskProfile : req.user.riskProfile;
  const db = getDb();

  db.prepare(`
    UPDATE users SET
      name = ?, phone = ?, occupation = ?, currency = ?,
      monthly_income_target = ?, monthly_savings_target = ?,
      risk_profile = ?, primary_goal = ?, reminders_enabled = ?
    WHERE id = ?
  `).run(
    String(name).trim().slice(0, 80),
    String(phone ?? req.user.phone).trim().slice(0, 40),
    String(occupation ?? req.user.occupation).trim().slice(0, 80),
    safeCurrency,
    Math.max(0, Number(monthlyIncomeTarget ?? req.user.monthlyIncomeTarget) || 0),
    Math.max(0, Number(monthlySavingsTarget ?? req.user.monthlySavingsTarget) || 0),
    safeRisk,
    String(primaryGoal ?? req.user.primaryGoal).trim().slice(0, 240),
    remindersEnabled === undefined ? (req.user.remindersEnabled ? 1 : 0) : remindersEnabled ? 1 : 0,
    req.userId
  );

  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId));
  return res.json({ user: updated });
});

router.put('/preferences', requireAuth, (req, res) => {
  const {
    theme,
    accentColor,
    density,
    remindersEnabled,
    alarmEnabled,
    alarmSound,
    alarmTone,
    alarmVolume,
    alarmSnoozeMin,
  } = req.body || {};

  const ALLOWED_THEMES = ['light', 'dark', 'system'];
  const ALLOWED_ACCENTS = ['emerald', 'ocean', 'indigo', 'amber'];
  const ALLOWED_DENSITY = ['comfortable', 'compact'];
  const ALLOWED_TONES = ['chime', 'bell', 'pulse'];

  const nextTheme = ALLOWED_THEMES.includes(theme) ? theme : req.user.theme;
  const nextAccent = ALLOWED_ACCENTS.includes(accentColor) ? accentColor : req.user.accentColor;
  const nextDensity = ALLOWED_DENSITY.includes(density) ? density : req.user.density;
  const nextReminders =
    remindersEnabled === undefined ? (req.user.remindersEnabled ? 1 : 0) : remindersEnabled ? 1 : 0;
  const nextAlarmEnabled =
    alarmEnabled === undefined ? (req.user.alarmEnabled ? 1 : 0) : alarmEnabled ? 1 : 0;
  const nextAlarmSound =
    alarmSound === undefined ? (req.user.alarmSound ? 1 : 0) : alarmSound ? 1 : 0;
  const nextTone = ALLOWED_TONES.includes(alarmTone) ? alarmTone : req.user.alarmTone;
  const nextVolume =
    alarmVolume === undefined
      ? req.user.alarmVolume
      : Math.max(0, Math.min(100, Math.round(Number(alarmVolume) || 0)));
  const nextSnooze =
    alarmSnoozeMin === undefined
      ? req.user.alarmSnoozeMin
      : Math.max(1, Math.min(60, Math.round(Number(alarmSnoozeMin) || 10)));

  const db = getDb();
  db.prepare(`
    UPDATE users SET
      theme = ?, accent_color = ?, density = ?, reminders_enabled = ?,
      alarm_enabled = ?, alarm_sound = ?, alarm_tone = ?, alarm_volume = ?, alarm_snooze_min = ?
    WHERE id = ?
  `).run(
    nextTheme,
    nextAccent,
    nextDensity,
    nextReminders,
    nextAlarmEnabled,
    nextAlarmSound,
    nextTone,
    nextVolume,
    nextSnooze,
    req.userId
  );

  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId));
  return res.json({ user: updated });
});

router.put('/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.userId);
  if (!verifyPassword(currentPassword, row.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), req.userId);
  return res.json({ message: 'Password updated successfully.' });
});

router.get('/export', requireAuth, (req, res) => {
  const db = getDb();
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: req.user,
    transactions: db.prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC').all(req.userId),
    habits: db.prepare('SELECT * FROM habits WHERE user_id = ?').all(req.userId),
    habitLogs: db.prepare('SELECT * FROM habit_logs WHERE user_id = ? ORDER BY completed_date DESC').all(req.userId),
    savingsGoals: db.prepare('SELECT * FROM savings_goals WHERE user_id = ?').all(req.userId),
    assets: db.prepare('SELECT * FROM assets WHERE user_id = ?').all(req.userId),
    netWorthSnapshots: db.prepare('SELECT * FROM net_worth_snapshots WHERE user_id = ? ORDER BY month ASC').all(req.userId),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="habitwealth-export.json"');
  return res.json(payload);
});

module.exports = router;
