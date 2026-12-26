const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { currentMonthStr, isValidDateStr, isValidMonthStr } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Rent & Housing',
  'Transport',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Healthcare',
  'Education',
  'Subscriptions',
  'Savings Transfer',
  'Other',
];

const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Dividends',
  'Bonus',
  'Gift',
  'Scholarship',
  'Other',
];

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

router.get('/meta', (req, res) => {
  res.json({ expenseCategories: EXPENSE_CATEGORIES, incomeCategories: INCOME_CATEGORIES });
});

router.get('/', (req, res) => {
  const { month, type, category, search } = req.query;
  const db = getDb();

  const clauses = ['user_id = ?'];
  const params = [req.userId];

  if (month && isValidMonthStr(month)) {
    clauses.push('date LIKE ?');
    params.push(`${month}%`);
  }
  if (type === 'income' || type === 'expense') {
    clauses.push('type = ?');
    params.push(type);
  }
  if (category && category !== 'all') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (search && String(search).trim()) {
    clauses.push('(title LIKE ? OR notes LIKE ? OR category LIKE ?)');
    const q = `%${String(search).trim()}%`;
    params.push(q, q, q);
  }

  const where = clauses.join(' AND ');
  const transactions = db
    .prepare(`SELECT * FROM transactions WHERE ${where} ORDER BY date DESC, id DESC`)
    .all(...params);

  let totalIncome = 0;
  let totalExpense = 0;
  const categoryTotals = {};
  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += Number(tx.amount);
    } else {
      totalExpense += Number(tx.amount);
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + Number(tx.amount);
    }
  }

  const breakdown = Object.entries(categoryTotals)
    .map(([name, amount]) => ({
      name,
      amount: Math.round(amount * 100) / 100,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return res.json({
    transactions,
    summary: {
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      netCashFlow: Math.round((totalIncome - totalExpense) * 100) / 100,
      savingsRate: totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10 : 0,
      count: transactions.length,
    },
    breakdown,
  });
});

router.get('/export/csv', (req, res) => {
  const { month } = req.query;
  const db = getDb();
  let rows;
  if (month && isValidMonthStr(month)) {
    rows = db
      .prepare('SELECT date, type, category, title, amount, payment_method, notes FROM transactions WHERE user_id = ? AND date LIKE ? ORDER BY date DESC')
      .all(req.userId, `${month}%`);
  } else {
    rows = db
      .prepare('SELECT date, type, category, title, amount, payment_method, notes FROM transactions WHERE user_id = ? ORDER BY date DESC')
      .all(req.userId);
  }

  const header = ['Date', 'Type', 'Category', 'Title', 'Amount', 'Payment Method', 'Notes'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([r.date, r.type, r.category, r.title, Number(r.amount).toFixed(2), r.payment_method, r.notes].map(csvEscape).join(','));
  }

  const filename = month && isValidMonthStr(month) ? `habitwealth-transactions-${month}.csv` : 'habitwealth-transactions.csv';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(lines.join('\r\n'));
});

router.get('/monthly-report', (req, res) => {
  const month = isValidMonthStr(req.query.month) ? req.query.month : currentMonthStr();
  const db = getDb();

  const rows = db
    .prepare('SELECT type, category, amount, date FROM transactions WHERE user_id = ? AND date LIKE ?')
    .all(req.userId, `${month}%`);

  let income = 0;
  let expense = 0;
  const byCategory = {};
  const byDay = {};

  for (const r of rows) {
    const amt = Number(r.amount);
    if (r.type === 'income') {
      income += amt;
    } else {
      expense += amt;
      byCategory[r.category] = (byCategory[r.category] || 0) + amt;
      const day = r.date.slice(8, 10);
      byDay[day] = (byDay[day] || 0) + amt;
    }
  }

  const topCategories = Object.entries(byCategory)
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount * 100) / 100,
      share: expense > 0 ? Math.round((amount / expense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const dailySpending = Object.entries(byDay)
    .map(([day, amount]) => ({ day, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => a.day.localeCompare(b.day));

  return res.json({
    month,
    totalIncome: Math.round(income * 100) / 100,
    totalExpense: Math.round(expense * 100) / 100,
    netSavings: Math.round((income - expense) * 100) / 100,
    savingsRate: income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0,
    transactionCount: rows.length,
    topCategories,
    dailySpending,
  });
});

router.post('/', (req, res) => {
  const { type, category, title, amount, date, paymentMethod = 'Debit Card', notes = '' } = req.body || {};

  if (type !== 'income' && type !== 'expense') {
    return res.status(400).json({ error: 'Transaction type must be income or expense.' });
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 100_000_000) {
    return res.status(400).json({ error: 'Amount must be a positive number.' });
  }
  if (!title || String(title).trim().length < 2) {
    return res.status(400).json({ error: 'Please provide a short description.' });
  }
  if (!category || String(category).trim().length === 0) {
    return res.status(400).json({ error: 'Please select a category.' });
  }
  if (!isValidDateStr(date)) {
    return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO transactions (user_id, type, category, title, amount, date, payment_method, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.userId,
    type,
    String(category).trim().slice(0, 60),
    String(title).trim().slice(0, 120),
    Math.round(numAmount * 100) / 100,
    date,
    String(paymentMethod).trim().slice(0, 40),
    String(notes).trim().slice(0, 300),
    now
  );

  const created = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ transaction: created });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }

  const {
    type = existing.type,
    category = existing.category,
    title = existing.title,
    amount = existing.amount,
    date = existing.date,
    paymentMethod = existing.payment_method,
    notes = existing.notes,
  } = req.body || {};

  if (type !== 'income' && type !== 'expense') {
    return res.status(400).json({ error: 'Invalid transaction type.' });
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Amount must be a positive number.' });
  }
  if (!isValidDateStr(date)) {
    return res.status(400).json({ error: 'Invalid date format.' });
  }

  db.prepare(`
    UPDATE transactions SET
      type = ?, category = ?, title = ?, amount = ?, date = ?, payment_method = ?, notes = ?
    WHERE id = ? AND user_id = ?
  `).run(
    type,
    String(category).trim().slice(0, 60),
    String(title).trim().slice(0, 120),
    Math.round(numAmount * 100) / 100,
    date,
    String(paymentMethod).trim().slice(0, 40),
    String(notes).trim().slice(0, 300),
    id,
    req.userId
  );

  const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  return res.json({ transaction: updated });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const result = db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  return res.json({ message: 'Transaction deleted.' });
});

module.exports = router;
