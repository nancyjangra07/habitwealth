const express = require('express');
const { getDb, recordCurrentSnapshot } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { todayStr, currentMonthStr, addMonths, computeHabitStats } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const today = todayStr();
  const thisMonth = currentMonthStr();
  const lastMonth = addMonths(thisMonth, -1);

  // Sync live net worth snapshot
  const nw = recordCurrentSnapshot(db, req.userId, thisMonth);
  const snapshots = db
    .prepare('SELECT month, net_worth, total_assets, total_liabilities FROM net_worth_snapshots WHERE user_id = ? ORDER BY month ASC LIMIT 12')
    .all(req.userId)
    .map((s) => ({
      month: s.month,
      netWorth: Number(s.net_worth),
      totalAssets: Number(s.total_assets),
      totalLiabilities: Number(s.total_liabilities),
    }));

  const prevSnap = snapshots.find((s) => s.month === lastMonth);
  const momDelta = prevSnap ? Math.round((nw.netWorth - prevSnap.netWorth) * 100) / 100 : 0;
  const momPct = prevSnap && prevSnap.netWorth > 0 ? Math.round(((nw.netWorth - prevSnap.netWorth) / prevSnap.netWorth) * 1000) / 10 : 0;

  // Current month cash flow
  const monthTx = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
      FROM transactions
      WHERE user_id = ? AND date LIKE ?
    `)
    .get(req.userId, `${thisMonth}%`);
  const monthlyIncome = Math.round(Number(monthTx.income) * 100) / 100;
  const monthlyExpense = Math.round(Number(monthTx.expense) * 100) / 100;
  const monthlySavings = Math.round((monthlyIncome - monthlyExpense) * 100) / 100;
  const savingsRate = monthlyIncome > 0 ? Math.round((monthlySavings / monthlyIncome) * 1000) / 10 : 0;

  // Spending breakdown for current month
  const spendingBreakdown = db
    .prepare(`
      SELECT category AS name, ROUND(SUM(amount), 2) AS value
      FROM transactions
      WHERE user_id = ? AND type = 'expense' AND date LIKE ?
      GROUP BY category
      ORDER BY value DESC
      LIMIT 6
    `)
    .all(req.userId, `${thisMonth}%`);

  // Recent transactions
  const recentTransactions = db
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 6')
    .all(req.userId);

  // Habits summary & reminders
  const habitRows = db.prepare('SELECT * FROM habits WHERE user_id = ? AND active = 1').all(req.userId);
  const habits = habitRows.map((h) => {
    const keys = db.prepare('SELECT period_key FROM habit_logs WHERE habit_id = ?').all(h.id).map((r) => r.period_key);
    const stats = computeHabitStats(h.frequency, keys, today);
    return {
      id: h.id,
      name: h.name,
      category: h.category,
      frequency: h.frequency,
      reminderTime: h.reminder_time,
      reminderEnabled: Boolean(h.reminder_enabled),
      color: h.color,
      isChallenge: Boolean(h.is_challenge),
      challengeTargetDays: Number(h.challenge_target_days || 0),
      ...stats,
    };
  });

  const bestStreak = habits.reduce((m, h) => Math.max(m, h.currentStreak), 0);
  const avgHabitRate = habits.length
    ? Math.round(habits.reduce((s, h) => s + h.completionRate, 0) / habits.length)
    : 0;
  const completedTodayCount = habits.filter((h) => h.completedCurrent).length;
  const reminders = habits.filter((h) => h.reminderEnabled && !h.completedCurrent);

  // Goals preview (respect active & focused goals chosen in Settings)
  const goals = db
    .prepare(`
      SELECT id, name, category, target_amount, current_amount, target_date, color, priority, is_focused
      FROM savings_goals
      WHERE user_id = ? AND is_active = 1
      ORDER BY is_focused DESC, CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, target_date ASC
      LIMIT 4
    `)
    .all(req.userId)
    .map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      targetAmount: Number(g.target_amount),
      currentAmount: Number(g.current_amount),
      progress: Math.min(100, Math.round((Number(g.current_amount) / Number(g.target_amount)) * 1000) / 10),
      targetDate: g.target_date,
      color: g.color,
      isFocused: Boolean(g.is_focused),
    }));

  const allGoalsSummary = db
    .prepare('SELECT COALESCE(SUM(target_amount), 0) AS target, COALESCE(SUM(current_amount), 0) AS saved, COUNT(*) AS count FROM savings_goals WHERE user_id = ? AND is_active = 1')
    .get(req.userId);

  // Motivational insight derived from live metrics
  let insight;
  if (savingsRate >= 25 && bestStreak >= 7) {
    insight = {
      title: 'Compounding momentum is working for you',
      message: `You are saving ${savingsRate}% of your income this month while maintaining a ${bestStreak}-period habit streak. Stay consistent and keep feeding your highest-priority goal.`,
      tone: 'success',
    };
  } else if (reminders.length > 0) {
    insight = {
      title: `${reminders.length} financial habit${reminders.length > 1 ? 's' : ''} ready to check off`,
      message: `Small daily actions drive long-term wealth. Completing "${reminders[0].name}" keeps your streak alive today.`,
      tone: 'amber',
    };
  } else if (monthlyIncome > 0 && monthlySavings > 0) {
    insight = {
      title: 'Positive cash flow locked in',
      message: `You have saved ${monthlySavings.toFixed(2)} so far this month (${savingsRate}% savings rate). Consider moving part of the surplus into investments or a savings goal.`,
      tone: 'success',
    };
  } else {
    insight = {
      title: 'Welcome to HabitWealth — start with one small win',
      message: 'Log an income source, add today’s expense, or complete your first daily habit to unlock personalized wealth growth insights.',
      tone: 'info',
    };
  }

  return res.json({
    month: thisMonth,
    netWorth: {
      value: nw.netWorth,
      totalAssets: nw.totalAssets,
      totalLiabilities: nw.totalLiabilities,
      totalSavings: nw.totalSavings,
      totalInvestments: nw.totalInvestments,
      momDelta,
      momPct,
    },
    cashFlow: {
      monthlyIncome,
      monthlyExpense,
      monthlySavings,
      savingsRate,
    },
    habitSummary: {
      totalHabits: habits.length,
      completedTodayCount,
      bestStreak,
      avgHabitRate,
      dueCount: reminders.length,
    },
    goalsSummary: {
      count: allGoalsSummary.count,
      totalTarget: Number(allGoalsSummary.target),
      totalSaved: Number(allGoalsSummary.saved),
      overallProgress:
        allGoalsSummary.target > 0
          ? Math.round((Number(allGoalsSummary.saved) / Number(allGoalsSummary.target)) * 1000) / 10
          : 0,
    },
    snapshots,
    spendingBreakdown,
    recentTransactions,
    habits: habits.slice(0, 5),
    reminders,
    goals,
    insight,
  });
});

module.exports = router;
