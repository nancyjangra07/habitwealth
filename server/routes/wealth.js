const express = require('express');
const { getDb, recordCurrentSnapshot } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { currentMonthStr, addMonths } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

const ASSET_CATEGORIES = [
  { key: 'cash', label: 'Cash & Checking' },
  { key: 'savings', label: 'High-Yield Savings' },
  { key: 'investments', label: 'Stocks & ETFs' },
  { key: 'retirement', label: 'Retirement (401k / IRA)' },
  { key: 'crypto', label: 'Digital Assets' },
  { key: 'property', label: 'Real Estate & Property' },
  { key: 'other', label: 'Other Assets' },
];

const LIABILITY_CATEGORIES = [
  { key: 'student_loan', label: 'Student Loan' },
  { key: 'credit_card', label: 'Credit Card Balance' },
  { key: 'auto_loan', label: 'Auto Loan' },
  { key: 'mortgage', label: 'Mortgage' },
  { key: 'other_debt', label: 'Other Debt' },
];

router.get('/meta', (req, res) => {
  res.json({ assetCategories: ASSET_CATEGORIES, liabilityCategories: LIABILITY_CATEGORIES });
});

router.get('/analytics', (req, res) => {
  const db = getDb();
  const range = String(req.query.range || '6M').toUpperCase();
  const monthLimit = range === '3M' ? 3 : range === '1Y' ? 12 : range === 'ALL' ? 120 : 6;
  const thisMonth = currentMonthStr();

  // Keep current month snapshot synced with live asset balances
  recordCurrentSnapshot(db, req.userId, thisMonth);

  const accounts = db
    .prepare('SELECT * FROM assets WHERE user_id = ? ORDER BY type ASC, balance DESC')
    .all(req.userId);

  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalSavings = 0;
  let totalInvestments = 0;
  const allocationMap = {};

  for (const a of accounts) {
    const bal = Number(a.balance);
    if (a.type === 'asset') {
      totalAssets += bal;
      allocationMap[a.category] = (allocationMap[a.category] || 0) + bal;
      if (a.category === 'cash' || a.category === 'savings') totalSavings += bal;
      if (['investments', 'retirement', 'crypto'].includes(a.category)) totalInvestments += bal;
    } else {
      totalLiabilities += bal;
    }
  }

  const netWorth = Math.round((totalAssets - totalLiabilities) * 100) / 100;

  const allSnapshots = db
    .prepare('SELECT month, total_assets, total_liabilities, net_worth, total_savings, total_investments FROM net_worth_snapshots WHERE user_id = ? ORDER BY month ASC')
    .all(req.userId);

  const snapshots = allSnapshots.slice(-monthLimit).map((s) => ({
    month: s.month,
    label: s.month,
    totalAssets: Number(s.total_assets),
    totalLiabilities: Number(s.total_liabilities),
    netWorth: Number(s.net_worth),
    totalSavings: Number(s.total_savings),
    totalInvestments: Number(s.total_investments),
  }));

  const firstNW = snapshots.length ? snapshots[0].netWorth : netWorth;
  const netWorthChange = Math.round((netWorth - firstNW) * 100) / 100;
  const netWorthChangePct = firstNW > 0 ? Math.round(((netWorth - firstNW) / firstNW) * 1000) / 10 : 0;

  const categoryLabel = (key) =>
    ASSET_CATEGORIES.find((c) => c.key === key)?.label || key;

  const allocation = Object.entries(allocationMap)
    .map(([key, value]) => ({
      key,
      name: categoryLabel(key),
      value: Math.round(value * 100) / 100,
      percentage: totalAssets > 0 ? Math.round((value / totalAssets) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  // Cash flow trend across last 6 months (or 12M)
  const cfMonths = range === '3M' ? 3 : range === '1Y' ? 12 : 6;
  const cashFlowSeries = [];
  for (let i = cfMonths - 1; i >= 0; i -= 1) {
    const mo = addMonths(thisMonth, -i);
    const row = db
      .prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
        FROM transactions
        WHERE user_id = ? AND date LIKE ?
      `)
      .get(req.userId, `${mo}%`);
    const income = Math.round(Number(row.income) * 100) / 100;
    const expense = Math.round(Number(row.expense) * 100) / 100;
    const savings = Math.round((income - expense) * 100) / 100;
    const savingsRate = income > 0 ? Math.round((savings / income) * 1000) / 10 : 0;
    cashFlowSeries.push({ month: mo, income, expense, savings, savingsRate });
  }

  return res.json({
    summary: {
      netWorth,
      totalAssets: Math.round(totalAssets * 100) / 100,
      totalLiabilities: Math.round(totalLiabilities * 100) / 100,
      totalSavings: Math.round(totalSavings * 100) / 100,
      totalInvestments: Math.round(totalInvestments * 100) / 100,
      debtToAssetRatio: totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 1000) / 10 : 0,
      netWorthChange,
      netWorthChangePct,
    },
    accounts,
    allocation,
    snapshots,
    cashFlowSeries,
  });
});

router.post('/accounts', (req, res) => {
  const { name, type, category, balance, annualYield = 0, institution = '', notes = '' } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Account name must be at least 2 characters.' });
  }
  if (type !== 'asset' && type !== 'liability') {
    return res.status(400).json({ error: 'Type must be asset or liability.' });
  }
  const numBal = Number(balance);
  if (!Number.isFinite(numBal) || numBal < 0) {
    return res.status(400).json({ error: 'Balance must be a non-negative number.' });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO assets (user_id, name, type, category, balance, annual_yield, institution, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.userId,
    String(name).trim().slice(0, 100),
    type,
    String(category || (type === 'asset' ? 'savings' : 'other_debt')).slice(0, 40),
    Math.round(numBal * 100) / 100,
    Number(annualYield) || 0,
    String(institution).trim().slice(0, 80),
    String(notes).trim().slice(0, 240),
    now
  );

  recordCurrentSnapshot(db, req.userId, currentMonthStr());
  const account = db.prepare('SELECT * FROM assets WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ account });
});

router.put('/accounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM assets WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  const {
    name = existing.name,
    type = existing.type,
    category = existing.category,
    balance = existing.balance,
    annualYield = existing.annual_yield,
    institution = existing.institution,
    notes = existing.notes,
  } = req.body || {};

  const numBal = Number(balance);
  if (!Number.isFinite(numBal) || numBal < 0) {
    return res.status(400).json({ error: 'Balance cannot be negative.' });
  }

  db.prepare(`
    UPDATE assets SET
      name = ?, type = ?, category = ?, balance = ?, annual_yield = ?, institution = ?, notes = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    String(name).trim().slice(0, 100),
    type === 'liability' ? 'liability' : 'asset',
    String(category).slice(0, 40),
    Math.round(numBal * 100) / 100,
    Number(annualYield) || 0,
    String(institution).trim().slice(0, 80),
    String(notes).trim().slice(0, 240),
    new Date().toISOString(),
    id,
    req.userId
  );

  recordCurrentSnapshot(db, req.userId, currentMonthStr());
  const account = db.prepare('SELECT * FROM assets WHERE id = ?').get(id);
  return res.json({ account });
});

router.delete('/accounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const result = db.prepare('DELETE FROM assets WHERE id = ? AND user_id = ?').run(id, req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  recordCurrentSnapshot(db, req.userId, currentMonthStr());
  return res.json({ message: 'Account removed.' });
});

module.exports = router;
