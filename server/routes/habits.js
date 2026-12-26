const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { todayStr, addDays, periodKeyForDate, computeHabitStats, isValidDateStr } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

const ALLOWED_FREQUENCIES = ['daily', 'weekly', 'monthly'];
const ALLOWED_CATEGORIES = ['saving', 'budgeting', 'investing', 'spending'];

function hydrateHabit(db, habit, today) {
  const logs = db
    .prepare('SELECT period_key, completed_date, value, note FROM habit_logs WHERE habit_id = ? ORDER BY completed_date DESC')
    .all(habit.id);

  const periodKeys = logs.map((l) => l.period_key);
  const stats = computeHabitStats(habit.frequency, periodKeys, today);
  const logDateSet = new Set(logs.map((l) => l.completed_date));

  // Build 28-day heatmap array for daily habits (or recent period indicators)
  const heatmap = [];
  for (let i = 27; i >= 0; i -= 1) {
    const dt = addDays(today, -i);
    const key = periodKeyForDate(habit.frequency, dt);
    heatmap.push({
      date: dt,
      completed: periodKeys.includes(key),
      exactLog: logDateSet.has(dt),
    });
  }

  return {
    id: habit.id,
    name: habit.name,
    category: habit.category,
    frequency: habit.frequency,
    targetAmount: Number(habit.target_amount || 0),
    reminderTime: habit.reminder_time || '09:00',
    reminderEnabled: Boolean(habit.reminder_enabled),
    color: habit.color || '#0D6E52',
    isChallenge: Boolean(habit.is_challenge),
    challengeTargetDays: Number(habit.challenge_target_days || 0),
    active: Boolean(habit.active),
    createdAt: habit.created_at,
    ...stats,
    heatmap,
  };
}

router.get('/', (req, res) => {
  const db = getDb();
  const today = todayStr();
  const rows = db
    .prepare('SELECT * FROM habits WHERE user_id = ? AND active = 1 ORDER BY is_challenge ASC, id ASC')
    .all(req.userId);

  const habits = rows.map((h) => hydrateHabit(db, h, today));

  const dueToday = habits.filter((h) => !h.completedCurrent);
  const completedToday = habits.filter((h) => h.completedCurrent);
  const avgCompletionRate = habits.length
    ? Math.round(habits.reduce((acc, h) => acc + h.completionRate, 0) / habits.length)
    : 0;
  const longestStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak, h.bestStreak), 0);
  const activeBestStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);

  // Build aggregate 28-day daily completion count for chart
  const dailyTrend = [];
  for (let i = 27; i >= 0; i -= 1) {
    const dt = addDays(today, -i);
    const label = dt.slice(5);
    const done = habits.reduce((count, h) => {
      const cell = h.heatmap.find((c) => c.date === dt);
      return count + (cell && cell.completed ? 1 : 0);
    }, 0);
    dailyTrend.push({ date: dt, label, completed: done, total: habits.length });
  }

  return res.json({
    habits,
    summary: {
      totalHabits: habits.length,
      completedCurrent: completedToday.length,
      dueCurrent: dueToday.length,
      avgCompletionRate,
      longestStreak,
      activeBestStreak,
      activeChallenges: habits.filter((h) => h.isChallenge).length,
    },
    reminders: habits
      .filter((h) => h.reminderEnabled && !h.completedCurrent)
      .map((h) => ({
        id: h.id,
        name: h.name,
        category: h.category,
        frequency: h.frequency,
        reminderTime: h.reminderTime,
        currentStreak: h.currentStreak,
      }))
      .sort((a, b) => a.reminderTime.localeCompare(b.reminderTime)),
    dailyTrend,
  });
});

router.post('/', (req, res) => {
  const {
    name,
    category = 'saving',
    frequency = 'daily',
    targetAmount = 0,
    reminderTime = '09:00',
    reminderEnabled = true,
    color = '#0D6E52',
    isChallenge = false,
    challengeTargetDays = 0,
  } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Habit name must be at least 2 characters.' });
  }
  if (!ALLOWED_FREQUENCIES.includes(frequency)) {
    return res.status(400).json({ error: 'Frequency must be daily, weekly, or monthly.' });
  }
  const safeCat = ALLOWED_CATEGORIES.includes(category) ? category : 'saving';

  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO habits (
      user_id, name, category, frequency, target_amount, reminder_time,
      reminder_enabled, color, is_challenge, challenge_target_days, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    req.userId,
    String(name).trim().slice(0, 100),
    safeCat,
    frequency,
    Math.max(0, Number(targetAmount) || 0),
    /^\d{2}:\d{2}$/.test(reminderTime) ? reminderTime : '09:00',
    reminderEnabled ? 1 : 0,
    String(color).slice(0, 20),
    isChallenge ? 1 : 0,
    isChallenge ? Math.max(1, Number(challengeTargetDays) || 30) : 0,
    now
  );

  const created = db.prepare('SELECT * FROM habits WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ habit: hydrateHabit(db, created, todayStr()) });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM habits WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Habit not found.' });
  }

  const {
    name = existing.name,
    category = existing.category,
    frequency = existing.frequency,
    targetAmount = existing.target_amount,
    reminderTime = existing.reminder_time,
    reminderEnabled = Boolean(existing.reminder_enabled),
    color = existing.color,
  } = req.body || {};

  if (!ALLOWED_FREQUENCIES.includes(frequency)) {
    return res.status(400).json({ error: 'Invalid frequency.' });
  }
  const safeCat = ALLOWED_CATEGORIES.includes(category) ? category : existing.category;

  db.prepare(`
    UPDATE habits SET
      name = ?, category = ?, frequency = ?, target_amount = ?,
      reminder_time = ?, reminder_enabled = ?, color = ?
    WHERE id = ? AND user_id = ?
  `).run(
    String(name).trim().slice(0, 100),
    safeCat,
    frequency,
    Math.max(0, Number(targetAmount) || 0),
    /^\d{2}:\d{2}$/.test(reminderTime) ? reminderTime : '09:00',
    reminderEnabled ? 1 : 0,
    String(color).slice(0, 20),
    id,
    req.userId
  );

  const updated = db.prepare('SELECT * FROM habits WHERE id = ?').get(id);
  return res.json({ habit: hydrateHabit(db, updated, todayStr()) });
});

router.post('/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const habit = db.prepare('SELECT * FROM habits WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!habit) {
    return res.status(404).json({ error: 'Habit not found.' });
  }

  const date = isValidDateStr(req.body?.date) ? req.body.date : todayStr();
  const periodKey = periodKeyForDate(habit.frequency, date);

  const existing = db
    .prepare('SELECT id FROM habit_logs WHERE habit_id = ? AND period_key = ?')
    .get(id, periodKey);

  let completed;
  if (existing) {
    db.prepare('DELETE FROM habit_logs WHERE id = ?').run(existing.id);
    completed = false;
  } else {
    db.prepare(`
      INSERT INTO habit_logs (habit_id, user_id, period_key, completed_date, value, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.userId,
      periodKey,
      date,
      Math.max(0, Number(req.body?.value ?? habit.target_amount) || 0),
      String(req.body?.note || '').trim().slice(0, 200),
      new Date().toISOString()
    );
    completed = true;
  }

  return res.json({
    completed,
    habit: hydrateHabit(db, habit, todayStr()),
  });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const result = db.prepare('DELETE FROM habits WHERE id = ? AND user_id = ?').run(id, req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Habit not found.' });
  }
  return res.json({ message: 'Habit deleted.' });
});

module.exports = router;
