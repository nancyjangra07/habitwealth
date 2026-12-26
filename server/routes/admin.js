const express = require('express');
const { getDb, sanitizeUser } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { todayStr, currentMonthStr, addMonths, computeHabitStats } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth, requireAdmin);

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

router.get('/overview', (req, res) => {
  const db = getDb();
  const today = todayStr();
  const thisMonth = currentMonthStr();

  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.status === 'active').length;
  const sevenDaysAgo = Date.now() - 7 * 86400_000;
  const engagedUsers = users.filter((u) => new Date(u.last_active_at).getTime() >= sevenDaysAgo).length;
  const engagementRate = totalUsers > 0 ? Math.round((engagedUsers / totalUsers) * 1000) / 10 : 0;

  // Habit completion KPI across all users
  const allHabits = db.prepare('SELECT id, frequency, category FROM habits WHERE active = 1').all();
  const catAgg = {};
  let rateSum = 0;
  for (const h of allHabits) {
    const keys = db.prepare('SELECT period_key FROM habit_logs WHERE habit_id = ?').all(h.id).map((r) => r.period_key);
    const st = computeHabitStats(h.frequency, keys, today);
    rateSum += st.completionRate;
    if (!catAgg[h.category]) catAgg[h.category] = { sum: 0, count: 0 };
    catAgg[h.category].sum += st.completionRate;
    catAgg[h.category].count += 1;
  }
  const avgHabitCompletionRate = allHabits.length ? Math.round(rateSum / allHabits.length) : 0;
  const habitByCategory = Object.entries(catAgg).map(([category, v]) => ({
    category: category.charAt(0).toUpperCase() + category.slice(1),
    avgRate: Math.round(v.sum / v.count),
    habits: v.count,
  }));

  // Savings goal completion KPI
  const goals = db.prepare('SELECT target_amount, current_amount FROM savings_goals').all();
  const avgGoalCompletionRate = goals.length
    ? Math.round(
        goals.reduce((s, g) => s + Math.min(100, (Number(g.current_amount) / Number(g.target_amount)) * 100), 0) /
          goals.length
      )
    : 0;

  const monthlyTx = db
    .prepare('SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS volume FROM transactions WHERE date LIKE ?')
    .get(`${thisMonth}%`);
  const totalTrackedVolume = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS volume, COUNT(*) AS count FROM transactions')
    .get();

  const openFeedbackCount = db
    .prepare("SELECT COUNT(*) AS count FROM feedback WHERE status != 'resolved'")
    .get().count;

  // Monthly activity series (last 6 months)
  const monthlyActivity = [];
  for (let i = 5; i >= 0; i -= 1) {
    const mo = addMonths(thisMonth, -i);
    const txRow = db
      .prepare('SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS volume FROM transactions WHERE date LIKE ?')
      .get(`${mo}%`);
    const habitLogs = db
      .prepare('SELECT COUNT(*) AS count FROM habit_logs WHERE completed_date LIKE ?')
      .get(`${mo}%`);
    monthlyActivity.push({
      month: mo,
      transactions: Number(txRow.count),
      habitCheckIns: Number(habitLogs.count),
      volume: Math.round(Number(txRow.volume)),
    });
  }

  return res.json({
    kpis: {
      totalUsers,
      activeUsers,
      engagedUsers,
      engagementRate,
      avgHabitCompletionRate,
      avgGoalCompletionRate,
      monthlyTransactions: Number(monthlyTx.count),
      monthlyVolume: Math.round(Number(monthlyTx.volume)),
      totalTransactions: Number(totalTrackedVolume.count),
      openFeedbackCount,
      totalHabits: allHabits.length,
      totalGoals: goals.length,
    },
    habitByCategory,
    monthlyActivity,
  });
});

router.get('/users', (req, res) => {
  const db = getDb();
  const q = String(req.query.search || '').trim().toLowerCase();
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();

  const enriched = rows
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    .map((u) => {
      const txCount = db.prepare('SELECT COUNT(*) AS c FROM transactions WHERE user_id = ?').get(u.id).c;
      const habitCount = db.prepare('SELECT COUNT(*) AS c FROM habits WHERE user_id = ? AND active = 1').get(u.id).c;
      const goalCount = db.prepare('SELECT COUNT(*) AS c FROM savings_goals WHERE user_id = ?').get(u.id).c;
      const nwRow = db
        .prepare('SELECT net_worth FROM net_worth_snapshots WHERE user_id = ? ORDER BY month DESC LIMIT 1')
        .get(u.id);
      return {
        ...sanitizeUser(u),
        stats: {
          transactions: Number(txCount),
          habits: Number(habitCount),
          goals: Number(goalCount),
          netWorth: nwRow ? Number(nwRow.net_worth) : 0,
        },
      };
    });

  return res.json({ users: enriched });
});

router.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, role } = req.body || {};
  const db = getDb();
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (id === req.userId && status === 'suspended') {
    return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
  }
  if (id === req.userId && role === 'user') {
    return res.status(400).json({ error: 'You cannot remove your own administrator role.' });
  }

  const nextStatus = status === 'suspended' || status === 'active' ? status : existing.status;
  const nextRole = role === 'admin' || role === 'user' ? role : existing.role;

  db.prepare('UPDATE users SET status = ?, role = ? WHERE id = ?').run(nextStatus, nextRole, id);
  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  return res.json({ user: updated });
});

router.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  if (id === req.userId) {
    return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
  }
  const db = getDb();
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'User not found.' });
  }
  return res.json({ message: 'User account deleted.' });
});

router.get('/feedback', (req, res) => {
  const db = getDb();
  const items = db
    .prepare(`
      SELECT f.*, u.name AS user_name, u.email AS user_email
      FROM feedback f
      JOIN users u ON u.id = f.user_id
      ORDER BY CASE f.status WHEN 'open' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END, f.created_at DESC
    `)
    .all();
  return res.json({ items });
});

router.patch('/feedback/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, adminResponse } = req.body || {};
  const db = getDb();
  const existing = db.prepare('SELECT * FROM feedback WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Feedback record not found.' });
  }
  const nextStatus = ['open', 'in_progress', 'resolved'].includes(status) ? status : existing.status;
  const nextResponse = adminResponse !== undefined ? String(adminResponse).trim().slice(0, 600) : existing.admin_response;

  db.prepare('UPDATE feedback SET status = ?, admin_response = ?, updated_at = ? WHERE id = ?').run(
    nextStatus,
    nextResponse,
    new Date().toISOString(),
    id
  );
  const updated = db
    .prepare(`
      SELECT f.*, u.name AS user_name, u.email AS user_email
      FROM feedback f JOIN users u ON u.id = f.user_id WHERE f.id = ?
    `)
    .get(id);
  return res.json({ item: updated });
});

router.get('/export/report', (req, res) => {
  const db = getDb();
  const users = db.prepare('SELECT id, name, email, role, status, occupation, currency, created_at, last_active_at FROM users ORDER BY id ASC').all();
  const lines = [['ID', 'Name', 'Email', 'Role', 'Status', 'Occupation', 'Transactions', 'Habits', 'Goals', 'Latest Net Worth'].join(',')];

  for (const u of users) {
    const tx = db.prepare('SELECT COUNT(*) AS c FROM transactions WHERE user_id = ?').get(u.id).c;
    const hb = db.prepare('SELECT COUNT(*) AS c FROM habits WHERE user_id = ? AND active = 1').get(u.id).c;
    const gl = db.prepare('SELECT COUNT(*) AS c FROM savings_goals WHERE user_id = ?').get(u.id).c;
    const nw = db.prepare('SELECT net_worth FROM net_worth_snapshots WHERE user_id = ? ORDER BY month DESC LIMIT 1').get(u.id);
    lines.push(
      [u.id, u.name, u.email, u.role, u.status, u.occupation, tx, hb, gl, nw ? Number(nw.net_worth).toFixed(2) : '0.00']
        .map(csvEscape)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="habitwealth-admin-analytics.csv"');
  return res.send(lines.join('\r\n'));
});

module.exports = router;
