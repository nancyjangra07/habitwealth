const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { todayStr, isValidDateStr } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

function enrichGoal(db, goal) {
  const target = Number(goal.target_amount);
  const current = Number(goal.current_amount);
  const remaining = Math.max(0, Math.round((target - current) * 100) / 100);
  const progress = Math.min(100, Math.round((current / target) * 1000) / 10);
  const monthlyPace = Number(goal.monthly_contribution || 0);
  const estimatedMonths = remaining > 0 && monthlyPace > 0 ? Math.ceil(remaining / monthlyPace) : remaining === 0 ? 0 : null;

  const contributions = db
    .prepare('SELECT id, amount, date, note FROM goal_contributions WHERE goal_id = ? ORDER BY date DESC, id DESC LIMIT 10')
    .all(goal.id);

  return {
    id: goal.id,
    name: goal.name,
    category: goal.category,
    targetAmount: target,
    currentAmount: current,
    remainingAmount: remaining,
    progress,
    isCompleted: current >= target,
    targetDate: goal.target_date,
    priority: goal.priority,
    monthlyContribution: monthlyPace,
    estimatedMonths,
    color: goal.color || '#0D6E52',
    notes: goal.notes || '',
    createdAt: goal.created_at,
    updatedAt: goal.updated_at,
    contributions,
  };
}

router.get('/', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT * FROM savings_goals
      WHERE user_id = ?
      ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, target_date ASC
    `)
    .all(req.userId);

  const goals = rows.map((g) => enrichGoal(db, g));
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const completedCount = goals.filter((g) => g.isCompleted).length;
  const overallProgress = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 1000) / 10 : 0;

  return res.json({
    goals,
    summary: {
      totalGoals: goals.length,
      completedCount,
      totalTarget: Math.round(totalTarget * 100) / 100,
      totalSaved: Math.round(totalSaved * 100) / 100,
      totalRemaining: Math.max(0, Math.round((totalTarget - totalSaved) * 100) / 100),
      overallProgress,
    },
  });
});

router.post('/', (req, res) => {
  const {
    name,
    category = 'Emergency Fund',
    targetAmount,
    currentAmount = 0,
    targetDate,
    priority = 'medium',
    monthlyContribution = 0,
    color = '#0D6E52',
    notes = '',
  } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Goal name must be at least 2 characters.' });
  }
  const numTarget = Number(targetAmount);
  const numCurrent = Number(currentAmount);
  if (!Number.isFinite(numTarget) || numTarget <= 0) {
    return res.status(400).json({ error: 'Target amount must be greater than 0.' });
  }
  if (!Number.isFinite(numCurrent) || numCurrent < 0) {
    return res.status(400).json({ error: 'Current saved amount cannot be negative.' });
  }
  if (!isValidDateStr(targetDate)) {
    return res.status(400).json({ error: 'Please select a valid target date.' });
  }

  const safePriority = ['high', 'medium', 'low'].includes(priority) ? priority : 'medium';
  const db = getDb();
  const now = new Date().toISOString();

  const result = db.prepare(`
    INSERT INTO savings_goals (
      user_id, name, category, target_amount, current_amount, target_date,
      priority, monthly_contribution, color, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.userId,
    String(name).trim().slice(0, 100),
    String(category).trim().slice(0, 60),
    Math.round(numTarget * 100) / 100,
    Math.round(numCurrent * 100) / 100,
    targetDate,
    safePriority,
    Math.max(0, Number(monthlyContribution) || 0),
    String(color).slice(0, 20),
    String(notes).trim().slice(0, 300),
    now,
    now
  );

  const created = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ goal: enrichGoal(db, created) });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Savings goal not found.' });
  }

  const {
    name = existing.name,
    category = existing.category,
    targetAmount = existing.target_amount,
    currentAmount = existing.current_amount,
    targetDate = existing.target_date,
    priority = existing.priority,
    monthlyContribution = existing.monthly_contribution,
    color = existing.color,
    notes = existing.notes,
  } = req.body || {};

  const numTarget = Number(targetAmount);
  const numCurrent = Number(currentAmount);
  if (!Number.isFinite(numTarget) || numTarget <= 0 || !Number.isFinite(numCurrent) || numCurrent < 0) {
    return res.status(400).json({ error: 'Invalid goal amounts.' });
  }
  if (!isValidDateStr(targetDate)) {
    return res.status(400).json({ error: 'Invalid target date.' });
  }

  db.prepare(`
    UPDATE savings_goals SET
      name = ?, category = ?, target_amount = ?, current_amount = ?, target_date = ?,
      priority = ?, monthly_contribution = ?, color = ?, notes = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    String(name).trim().slice(0, 100),
    String(category).trim().slice(0, 60),
    Math.round(numTarget * 100) / 100,
    Math.round(numCurrent * 100) / 100,
    targetDate,
    ['high', 'medium', 'low'].includes(priority) ? priority : existing.priority,
    Math.max(0, Number(monthlyContribution) || 0),
    String(color).slice(0, 20),
    String(notes).trim().slice(0, 300),
    new Date().toISOString(),
    id,
    req.userId
  );

  const updated = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(id);
  return res.json({ goal: enrichGoal(db, updated) });
});

router.post('/:id/contribute', (req, res) => {
  const id = Number(req.params.id);
  const { amount, date, note = '', logAsTransaction = false } = req.body || {};
  const numAmount = Number(amount);

  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Contribution amount must be greater than 0.' });
  }
  const safeDate = isValidDateStr(date) ? date : todayStr();

  const db = getDb();
  const goal = db.prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!goal) {
    return res.status(404).json({ error: 'Savings goal not found.' });
  }

  const now = new Date().toISOString();
  const rounded = Math.round(numAmount * 100) / 100;
  const newTotal = Math.round((Number(goal.current_amount) + rounded) * 100) / 100;

  db.prepare('UPDATE savings_goals SET current_amount = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    newTotal,
    now,
    id,
    req.userId
  );
  db.prepare(`
    INSERT INTO goal_contributions (goal_id, user_id, amount, date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.userId, rounded, safeDate, String(note).trim().slice(0, 200), now);

  if (logAsTransaction) {
    db.prepare(`
      INSERT INTO transactions (user_id, type, category, title, amount, date, payment_method, notes, goal_id, created_at)
      VALUES (?, 'expense', 'Savings Transfer', ?, ?, ?, 'Bank Transfer', ?, ?, ?)
    `).run(req.userId, `Contribution: ${goal.name}`, rounded, safeDate, String(note).trim().slice(0, 200), id, now);
  }

  const updated = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(id);
  return res.json({ goal: enrichGoal(db, updated) });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const result = db.prepare('DELETE FROM savings_goals WHERE id = ? AND user_id = ?').run(id, req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Savings goal not found.' });
  }
  return res.json({ message: 'Savings goal deleted.' });
});

module.exports = router;
