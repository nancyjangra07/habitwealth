const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const ALLOWED_CATS = ['feedback', 'bug', 'feature', 'complaint'];

router.get('/', (req, res) => {
  const db = getDb();
  const items = db
    .prepare('SELECT id, subject, category, message, status, admin_response, created_at, updated_at FROM feedback WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.userId);
  return res.json({ items });
});

router.post('/', (req, res) => {
  const { subject, category = 'feedback', message } = req.body || {};
  if (!subject || String(subject).trim().length < 3) {
    return res.status(400).json({ error: 'Please provide a brief subject (at least 3 characters).' });
  }
  if (!message || String(message).trim().length < 10) {
    return res.status(400).json({ error: 'Please describe your feedback or issue (at least 10 characters).' });
  }
  const safeCat = ALLOWED_CATS.includes(category) ? category : 'feedback';
  const now = new Date().toISOString();
  const db = getDb();

  const result = db.prepare(`
    INSERT INTO feedback (user_id, subject, category, message, status, admin_response, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'open', '', ?, ?)
  `).run(
    req.userId,
    String(subject).trim().slice(0, 140),
    safeCat,
    String(message).trim().slice(0, 1000),
    now,
    now
  );

  const item = db.prepare('SELECT * FROM feedback WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ item });
});

module.exports = router;
