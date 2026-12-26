const { getDb, recordCurrentSnapshot } = require('./index');
const { hashPassword } = require('../utils/crypto');
const { todayStr, currentMonthStr, addDays, addMonths, periodKeyForDate } = require('../utils/dates');

function seedIfNeeded({ force = false } = {}) {
  const db = getDb();
  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existing.count > 0 && !force) {
    return false;
  }

  if (force) {
    db.exec(`
      DELETE FROM feedback;
      DELETE FROM net_worth_snapshots;
      DELETE FROM assets;
      DELETE FROM goal_contributions;
      DELETE FROM transactions;
      DELETE FROM habit_logs;
      DELETE FROM habits;
      DELETE FROM savings_goals;
      DELETE FROM users;
    `);
  }

  const today = todayStr();
  const thisMonth = currentMonthStr();
  const nowIso = new Date().toISOString();

  // 1. Seed Users
  const insertUser = db.prepare(`
    INSERT INTO users (
      name, email, password_hash, role, status, phone, occupation, currency,
      monthly_income_target, monthly_savings_target, risk_profile, primary_goal,
      reminders_enabled, avatar_color, created_at, last_active_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const alexRes = insertUser.run(
    'Alex Rivera',
    'alex@habitwealth.app',
    hashPassword('WealthPass123!'),
    'user',
    'active',
    '+1 (512) 555-0148',
    'Software Engineer',
    'USD',
    6200,
    2000,
    'growth',
    'Build a 6-month emergency fund and grow net worth to $75,000',
    1,
    '#0D6E52',
    `${addMonths(thisMonth, -6)}-04T10:15:00.000Z`,
    nowIso
  );
  const alexId = Number(alexRes.lastInsertRowid);

  const priyaRes = insertUser.run(
    'Priya Nair',
    'priya@habitwealth.app',
    hashPassword('WealthPass123!'),
    'user',
    'active',
    '+1 (415) 555-0192',
    'Graduate Research Fellow',
    'USD',
    3400,
    900,
    'moderate',
    'Graduate debt-free and save $8,000 emergency reserve',
    1,
    '#0E7490',
    `${addMonths(thisMonth, -4)}-11T14:22:00.000Z`,
    `${addDays(today, -1)}T18:30:00.000Z`
  );
  const priyaId = Number(priyaRes.lastInsertRowid);

  const marcusRes = insertUser.run(
    'Marcus Chen',
    'marcus@habitwealth.app',
    hashPassword('WealthPass123!'),
    'user',
    'active',
    '+1 (206) 555-0174',
    'Junior UX Designer',
    'USD',
    4500,
    1100,
    'moderate',
    'Save for a reliable used car and start monthly ETF investing',
    1,
    '#7C3AED',
    `${addMonths(thisMonth, -2)}-19T09:05:00.000Z`,
    `${addDays(today, -3)}T12:10:00.000Z`
  );
  const marcusId = Number(marcusRes.lastInsertRowid);

  const adminRes = insertUser.run(
    'Elena Vance',
    'admin@habitwealth.app',
    hashPassword('AdminPass123!'),
    'admin',
    'active',
    '+1 (646) 555-0101',
    'Platform Administrator',
    'USD',
    8500,
    3000,
    'growth',
    'Keep HabitWealth reliable, insightful, and habit-first',
    1,
    '#0F172A',
    `${addMonths(thisMonth, -8)}-01T08:00:00.000Z`,
    nowIso
  );
  const adminId = Number(adminRes.lastInsertRowid);

  // 2. Seed Savings Goals (Alex, Priya, Marcus)
  const insertGoal = db.prepare(`
    INSERT INTO savings_goals (
      user_id, name, category, target_amount, current_amount, target_date,
      priority, monthly_contribution, color, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const gEmergency = Number(
    insertGoal.run(
      alexId,
      '6-Month Emergency Fund',
      'Emergency Fund',
      15000,
      11400,
      `${addMonths(thisMonth, 6)}-30`,
      'high',
      600,
      '#0D6E52',
      'Kept in high-yield savings earning 4.5% APY.',
      `${addMonths(thisMonth, -6)}-05T10:00:00.000Z`,
      nowIso
    ).lastInsertRowid
  );

  const gJapan = Number(
    insertGoal.run(
      alexId,
      'Autumn Trip to Japan',
      'Vacation',
      4200,
      2850,
      `${addMonths(thisMonth, 8)}-15`,
      'medium',
      250,
      '#0E7490',
      'Flights, rail pass, and boutique stays for 12 days.',
      `${addMonths(thisMonth, -5)}-12T10:00:00.000Z`,
      nowIso
    ).lastInsertRowid
  );

  const gHome = Number(
    insertGoal.run(
      alexId,
      'First Home Down Payment',
      'Home',
      45000,
      16800,
      `${addMonths(thisMonth, 32)}-01`,
      'high',
      850,
      '#1D4ED8',
      'Combining HYSA reserve with broad index ETF growth.',
      `${addMonths(thisMonth, -6)}-10T10:00:00.000Z`,
      nowIso
    ).lastInsertRowid
  );

  const gLaptop = Number(
    insertGoal.run(
      alexId,
      'Workstation & Laptop Upgrade',
      'Tech & Gear',
      2200,
      1980,
      `${addMonths(thisMonth, 1)}-28`,
      'low',
      220,
      '#D97706',
      'Almost ready — wait for seasonal sale before purchasing.',
      `${addMonths(thisMonth, -4)}-20T10:00:00.000Z`,
      nowIso
    ).lastInsertRowid
  );

  const gTax = Number(
    insertGoal.run(
      alexId,
      'Freelance Tax Reserve',
      'Taxes',
      3000,
      3000,
      `${addMonths(thisMonth, 2)}-15`,
      'high',
      0,
      '#168E61',
      'Fully funded ahead of quarterly filing deadline.',
      `${addMonths(thisMonth, -5)}-01T10:00:00.000Z`,
      nowIso
    ).lastInsertRowid
  );

  // Priya & Marcus goals
  insertGoal.run(
    priyaId,
    'Student Emergency Cushion',
    'Emergency Fund',
    8000,
    5200,
    `${addMonths(thisMonth, 7)}-01`,
    'high',
    400,
    '#0D6E52',
    'Covers rent and essentials for 4 months.',
    `${addMonths(thisMonth, -4)}-12T10:00:00.000Z`,
    nowIso
  );
  insertGoal.run(
    priyaId,
    'Conference Travel Fund',
    'Education',
    1800,
    1350,
    `${addMonths(thisMonth, 3)}-10`,
    'medium',
    150,
    '#0E7490',
    'International research symposium costs.',
    `${addMonths(thisMonth, -3)}-01T10:00:00.000Z`,
    nowIso
  );
  insertGoal.run(
    marcusId,
    'Reliable Used Car',
    'Vehicle',
    12000,
    4600,
    `${addMonths(thisMonth, 10)}-01`,
    'high',
    650,
    '#7C3AED',
    'Targeting a certified pre-owned hybrid hatchback.',
    `${addMonths(thisMonth, -2)}-20T10:00:00.000Z`,
    nowIso
  );
  insertGoal.run(
    adminId,
    'Annual Giving Fund',
    'Other',
    5000,
    3800,
    `${addMonths(thisMonth, 4)}-01`,
    'medium',
    300,
    '#0D6E52',
    'End-of-year charitable giving reserve.',
    `${addMonths(thisMonth, -6)}-01T10:00:00.000Z`,
    nowIso
  );

  // Goal contributions for Alex
  const insertContrib = db.prepare(`
    INSERT INTO goal_contributions (goal_id, user_id, amount, date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (let m = 5; m >= 0; m -= 1) {
    const mo = addMonths(thisMonth, -m);
    insertContrib.run(gEmergency, alexId, 600, `${mo}-05`, 'Automated monthly transfer', `${mo}-05T09:00:00.000Z`);
    insertContrib.run(gJapan, alexId, 250, `${mo}-12`, 'Freelance milestone cut', `${mo}-12T09:00:00.000Z`);
    insertContrib.run(gHome, alexId, 850, `${mo}-01`, 'Paycheck auto-save', `${mo}-01T09:00:00.000Z`);
  }
  insertContrib.run(gLaptop, alexId, 440, `${addMonths(thisMonth, -1)}-18`, 'Bonus allocation', nowIso);
  insertContrib.run(gTax, alexId, 500, `${addMonths(thisMonth, -1)}-22`, 'Final quarterly reserve', nowIso);

  // 3. Seed 6 months of realistic Income & Expense Transactions for Alex
  const insertTx = db.prepare(`
    INSERT INTO transactions (
      user_id, type, category, title, amount, date, payment_method, notes, goal_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const monthlyVariance = [
    { groceries: 412, dining: 248, utilities: 158, transit: 132, shopping: 290, entertainment: 95, freelance: 480 },
    { groceries: 386, dining: 215, utilities: 164, transit: 118, shopping: 165, entertainment: 110, freelance: 620 },
    { groceries: 428, dining: 194, utilities: 171, transit: 140, shopping: 225, entertainment: 82, freelance: 750 },
    { groceries: 395, dining: 262, utilities: 149, transit: 125, shopping: 310, entertainment: 120, freelance: 540 },
    { groceries: 378, dining: 185, utilities: 153, transit: 115, shopping: 140, entertainment: 76, freelance: 820 },
    { groceries: 364, dining: 168, utilities: 146, transit: 109, shopping: 195, entertainment: 68, freelance: 690 },
  ];

  const todayDay = Number(today.slice(8, 10));
  const safeDay = (d) => String(Math.min(d, todayDay)).padStart(2, '0');

  for (let i = 5; i >= 0; i -= 1) {
    const mo = addMonths(thisMonth, -i);
    const v = monthlyVariance[5 - i];
    const isCurrent = i === 0;
    const dStr = (day) => `${mo}-${isCurrent ? safeDay(day) : String(day).padStart(2, '0')}`;

    // Income
    insertTx.run(alexId, 'income', 'Salary', 'Primary Salary — TechCorp', 5400, dStr(1), 'Direct Deposit', 'Net monthly paycheck after 401(k)', null, `${dStr(1)}T08:00:00.000Z`);
    insertTx.run(alexId, 'income', 'Freelance', 'UI Audit & Consulting', v.freelance, dStr(14), 'Bank Transfer', 'Side project retainer', null, `${dStr(14)}T15:00:00.000Z`);
    if (i % 2 === 0) {
      insertTx.run(alexId, 'income', 'Dividends', 'ETF Quarterly / HYSA Interest', 142.5, dStr(20), 'Bank Transfer', 'Compound interest & dividends', null, `${dStr(20)}T09:30:00.000Z`);
    }

    // Core fixed expenses
    insertTx.run(alexId, 'expense', 'Rent & Housing', 'Apartment Rent', 1450, dStr(2), 'Bank Transfer', '1BR lease Austin TX', null, `${dStr(2)}T09:00:00.000Z`);
    insertTx.run(alexId, 'expense', 'Utilities', 'Electricity, Fiber & Water', v.utilities, dStr(6), 'Auto-Pay', 'Monthly utilities bundle', null, `${dStr(6)}T10:00:00.000Z`);
    insertTx.run(alexId, 'expense', 'Subscriptions', 'Music, Cloud & Dev Tools', 44.97, dStr(9), 'Credit Card', 'Spotify, iCloud, GitHub Pro', null, `${dStr(9)}T11:00:00.000Z`);
    insertTx.run(alexId, 'expense', 'Healthcare', 'Gym & Wellness Plan', 68, dStr(11), 'Credit Card', 'Local climbing gym membership', null, `${dStr(11)}T12:00:00.000Z`);

    // Variable expenses
    insertTx.run(alexId, 'expense', 'Food & Dining', 'Trader Joe’s & Fresh Market', Math.round(v.groceries * 0.6), dStr(4), 'Debit Card', 'Weekly meal prep groceries', null, `${dStr(4)}T17:15:00.000Z`);
    insertTx.run(alexId, 'expense', 'Food & Dining', 'Whole Foods Market', Math.round(v.groceries * 0.4), dStr(16), 'Credit Card', 'Pantry & produce restock', null, `${dStr(16)}T18:20:00.000Z`);
    insertTx.run(alexId, 'expense', 'Food & Dining', 'Restaurants & Coffee Shops', v.dining, dStr(19), 'Credit Card', 'Weekend brunch & cafe visits', null, `${dStr(19)}T13:10:00.000Z`);
    insertTx.run(alexId, 'expense', 'Transport', 'Metro Pass & Rideshare', v.transit, dStr(12), 'Credit Card', 'Commute & airport rides', null, `${dStr(12)}T08:40:00.000Z`);
    insertTx.run(alexId, 'expense', 'Shopping', 'Clothing & Home Essentials', v.shopping, dStr(15), 'Credit Card', 'Seasonal household items', null, `${dStr(15)}T16:45:00.000Z`);
    insertTx.run(alexId, 'expense', 'Entertainment', 'Movies & Weekend Events', v.entertainment, dStr(21), 'Credit Card', 'Concerts & cinema tickets', null, `${dStr(21)}T20:00:00.000Z`);
    insertTx.run(alexId, 'expense', 'Education', 'Finance Books & Courses', 39, dStr(17), 'Credit Card', 'Investing fundamentals audiobook', null, `${dStr(17)}T14:00:00.000Z`);
  }

  // Add a few realistic transactions for Priya & Marcus so Admin metrics are rich
  for (let i = 2; i >= 0; i -= 1) {
    const mo = addMonths(thisMonth, -i);
    insertTx.run(priyaId, 'income', 'Salary', 'Graduate Stipend', 2800, `${mo}-01`, 'Direct Deposit', 'Research fellowship', null, `${mo}-01T09:00:00.000Z`);
    insertTx.run(priyaId, 'expense', 'Rent & Housing', 'Shared Apartment Rent', 920, `${mo}-02`, 'Bank Transfer', 'Split with roommate', null, `${mo}-02T09:00:00.000Z`);
    insertTx.run(priyaId, 'expense', 'Food & Dining', 'Groceries & Campus Lunch', 385, `${mo}-10`, 'Debit Card', '', null, `${mo}-10T12:00:00.000Z`);
    insertTx.run(priyaId, 'expense', 'Education', 'Textbooks & Lab Fees', 140, `${mo}-15`, 'Credit Card', '', null, `${mo}-15T14:00:00.000Z`);

    insertTx.run(marcusId, 'income', 'Salary', 'UX Design Paycheck', 4350, `${mo}-01`, 'Direct Deposit', '', null, `${mo}-01T09:00:00.000Z`);
    insertTx.run(marcusId, 'expense', 'Rent & Housing', 'Studio Rent', 1320, `${mo}-03`, 'Bank Transfer', '', null, `${mo}-03T09:00:00.000Z`);
    insertTx.run(marcusId, 'expense', 'Food & Dining', 'Groceries & Takeout', 460, `${mo}-12`, 'Credit Card', '', null, `${mo}-12T18:00:00.000Z`);
    insertTx.run(marcusId, 'expense', 'Transport', 'Transit & Car Share', 165, `${mo}-18`, 'Credit Card', '', null, `${mo}-18T11:00:00.000Z`);
  }

  // 4. Seed Financial Habits & Realistic Completion Logs (Streaks + Heatmap!)
  const insertHabit = db.prepare(`
    INSERT INTO habits (
      user_id, name, category, frequency, target_amount, reminder_time,
      reminder_enabled, color, is_challenge, challenge_target_days, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  const insertLog = db.prepare(`
    INSERT OR IGNORE INTO habit_logs (habit_id, user_id, period_key, completed_date, value, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Alex's core habits
  const hSaveDaily = Number(insertHabit.run(alexId, 'Save $20 Into Emergency HYSA', 'saving', 'daily', 20, '08:30', 1, '#0D6E52', 0, 0, `${addMonths(thisMonth, -4)}-01T09:00:00.000Z`).lastInsertRowid);
  const hTrackExp = Number(insertHabit.run(alexId, 'Log All Daily Expenses', 'budgeting', 'daily', 0, '21:00', 1, '#0E7490', 0, 0, `${addMonths(thisMonth, -4)}-01T09:00:00.000Z`).lastInsertRowid);
  const hPackLunch = Number(insertHabit.run(alexId, 'Pack Lunch Instead of Takeout', 'spending', 'daily', 15, '07:45', 1, '#D97706', 0, 0, `${addMonths(thisMonth, -3)}-01T09:00:00.000Z`).lastInsertRowid);
  const hWeeklyBudget = Number(insertHabit.run(alexId, 'Sunday Budget & Goal Check-In', 'budgeting', 'weekly', 0, '18:00', 1, '#4F46E5', 0, 0, `${addMonths(thisMonth, -5)}-01T09:00:00.000Z`).lastInsertRowid);
  const hInvestMonthly = Number(insertHabit.run(alexId, 'Auto-Invest $500 in Index ETF', 'investing', 'monthly', 500, '09:00', 1, '#168E61', 0, 0, `${addMonths(thisMonth, -6)}-01T09:00:00.000Z`).lastInsertRowid);
  const hChallenge = Number(insertHabit.run(alexId, '30-Day Zero Impulse Buy Challenge', 'spending', 'daily', 25, '20:00', 1, '#DC2626', 1, 30, `${addDays(today, -22)}T09:00:00.000Z`).lastInsertRowid);

  // Seed logs for Alex
  // hSaveDaily: 18-day active streak + scattered earlier days
  for (let d = 0; d < 45; d += 1) {
    if (d <= 17 || (d > 19 && d % 3 !== 0)) {
      const dt = addDays(today, -d);
      insertLog.run(hSaveDaily, alexId, periodKeyForDate('daily', dt), dt, 20, 'Transferred $20', `${dt}T09:00:00.000Z`);
    }
  }
  // hTrackExp: 12-day active streak (leave today undone so user sees an actionable due reminder!)
  for (let d = 1; d < 45; d += 1) {
    if (d <= 12 || (d > 14 && d !== 22 && d !== 29 && d !== 36)) {
      const dt = addDays(today, -d);
      insertLog.run(hTrackExp, alexId, periodKeyForDate('daily', dt), dt, 0, 'All transactions logged', `${dt}T21:15:00.000Z`);
    }
  }
  // hPackLunch: 7-day active streak, today not logged yet
  for (let d = 1; d < 40; d += 1) {
    if (d <= 7 || (d > 9 && d % 4 !== 0)) {
      const dt = addDays(today, -d);
      insertLog.run(hPackLunch, alexId, periodKeyForDate('daily', dt), dt, 15, 'Meal prepped', `${dt}T12:30:00.000Z`);
    }
  }
  // hChallenge: 16 of 30 completed
  for (let d = 0; d < 20; d += 1) {
    if (d <= 8 || (d > 10 && d % 2 === 0)) {
      const dt = addDays(today, -d);
      insertLog.run(hChallenge, alexId, periodKeyForDate('daily', dt), dt, 25, 'Skipped impulse purchase', `${dt}T20:10:00.000Z`);
    }
  }
  // hWeeklyBudget: 8 consecutive weeks
  for (let w = 0; w < 10; w += 1) {
    if (w !== 8) {
      const dt = addDays(today, -w * 7);
      insertLog.run(hWeeklyBudget, alexId, periodKeyForDate('weekly', dt), dt, 0, 'Reviewed spending categories', `${dt}T18:30:00.000Z`);
    }
  }
  // hInvestMonthly: 6 consecutive months
  for (let m = 0; m < 6; m += 1) {
    const dt = `${addMonths(thisMonth, -m)}-05`;
    insertLog.run(hInvestMonthly, alexId, periodKeyForDate('monthly', dt), dt, 500, 'Purchased VOO ETF', `${dt}T10:00:00.000Z`);
  }

  // Priya & Marcus habits
  const pH1 = Number(insertHabit.run(priyaId, 'Save $10 Daily', 'saving', 'daily', 10, '09:00', 1, '#0D6E52', 0, 0, `${addMonths(thisMonth, -3)}-01T09:00:00.000Z`).lastInsertRowid);
  const pH2 = Number(insertHabit.run(priyaId, 'Review Weekly Food Spend', 'budgeting', 'weekly', 0, '19:00', 1, '#0E7490', 0, 0, `${addMonths(thisMonth, -3)}-01T09:00:00.000Z`).lastInsertRowid);
  for (let d = 0; d < 14; d += 1) {
    if (d !== 6 && d !== 11) {
      const dt = addDays(today, -d);
      insertLog.run(pH1, priyaId, dt, dt, 10, '', `${dt}T10:00:00.000Z`);
    }
  }
  for (let w = 0; w < 6; w += 1) {
    const dt = addDays(today, -w * 7);
    insertLog.run(pH2, priyaId, periodKeyForDate('weekly', dt), dt, 0, '', `${dt}T19:00:00.000Z`);
  }

  const mH1 = Number(insertHabit.run(marcusId, 'No-Delivery Weekdays', 'spending', 'daily', 18, '18:30', 1, '#7C3AED', 1, 21, `${addMonths(thisMonth, -1)}-01T09:00:00.000Z`).lastInsertRowid);
  for (let d = 0; d < 12; d += 1) {
    if (d % 3 !== 2) {
      const dt = addDays(today, -d);
      insertLog.run(mH1, marcusId, dt, dt, 18, '', `${dt}T19:00:00.000Z`);
    }
  }

  // 5. Seed Assets & Liabilities (Alex)
  const insertAsset = db.prepare(`
    INSERT INTO assets (user_id, name, type, category, balance, annual_yield, institution, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAsset.run(alexId, 'Primary Checking Account', 'asset', 'cash', 3850, 0.25, 'Ally Bank', 'Operating cash buffer', nowIso);
  insertAsset.run(alexId, 'High-Yield Savings (HYSA)', 'asset', 'savings', 16400, 4.5, 'Marcus by Goldman Sachs', 'Emergency fund + short-term goals', nowIso);
  insertAsset.run(alexId, 'S&P 500 Index ETF (VOO)', 'asset', 'investments', 19200, 9.8, 'Vanguard', 'Core long-term taxable brokerage', nowIso);
  insertAsset.run(alexId, 'Roth IRA Retirement Account', 'asset', 'retirement', 12850, 8.9, 'Fidelity', 'Total stock market index', nowIso);
  insertAsset.run(alexId, 'Bitcoin & ETH Cold Storage', 'asset', 'crypto', 2150, 0, 'Self-Custody', 'Capped at <5% of portfolio', nowIso);
  insertAsset.run(alexId, 'Federal Student Loan', 'liability', 'student_loan', 6800, 4.1, 'Nelnet', 'Paying $240/mo automatically', nowIso);
  insertAsset.run(alexId, 'Rewards Credit Card (Statement)', 'liability', 'credit_card', 940, 0, 'Chase Sapphire', 'Paid in full every month', nowIso);

  // Priya & Marcus assets
  insertAsset.run(priyaId, 'HYSA Savings', 'asset', 'savings', 6400, 4.4, 'Discover Bank', '', nowIso);
  insertAsset.run(priyaId, 'Starter ETF Portfolio', 'asset', 'investments', 3200, 8.2, 'Fidelity', '', nowIso);
  insertAsset.run(priyaId, 'Graduate Loan', 'liability', 'student_loan', 8900, 5.2, 'FedLoan', '', nowIso);

  insertAsset.run(marcusId, 'Checking & Car Fund', 'asset', 'savings', 7200, 4.1, 'SoFi', '', nowIso);
  insertAsset.run(marcusId, 'Credit Card Balance', 'liability', 'credit_card', 650, 0, 'Capital One', '', nowIso);

  // 6. Seed 6 months of Net Worth Snapshots (Alex) showing realistic growth
  const insertSnap = db.prepare(`
    INSERT OR REPLACE INTO net_worth_snapshots
      (user_id, month, total_assets, total_liabilities, net_worth, total_savings, total_investments, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const alexHistory = [
    { assets: 40200, liab: 9400, sav: 14800, inv: 22100 },
    { assets: 42950, liab: 9050, sav: 15900, inv: 23800 },
    { assets: 45800, liab: 8720, sav: 16850, inv: 25600 },
    { assets: 48650, liab: 8380, sav: 17900, inv: 27400 },
    { assets: 51400, liab: 8050, sav: 19100, inv: 30900 },
  ];
  alexHistory.forEach((h, idx) => {
    const mo = addMonths(thisMonth, -(5 - idx));
    insertSnap.run(alexId, mo, h.assets, h.liab, h.assets - h.liab, h.sav, h.inv, `${mo}-28T23:00:00.000Z`);
  });
  recordCurrentSnapshot(db, alexId, thisMonth);
  recordCurrentSnapshot(db, priyaId, thisMonth);
  recordCurrentSnapshot(db, marcusId, thisMonth);

  // 7. Seed User Feedback / Complaints for Admin Panel
  const insertFeedback = db.prepare(`
    INSERT INTO feedback (user_id, subject, category, message, status, admin_response, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertFeedback.run(
    alexId,
    'Love the streak heatmap on Habit Tracker',
    'feedback',
    'Seeing my consecutive days next to my net worth chart genuinely motivated me to stop ordering lunch on weekdays.',
    'resolved',
    'Thank you Alex! We are thrilled the streak heatmap is keeping you consistent.',
    `${addDays(today, -14)}T11:20:00.000Z`,
    `${addDays(today, -12)}T09:10:00.000Z`
  );
  insertFeedback.run(
    priyaId,
    'Add recurring expense templates',
    'feature',
    'Would be awesome to auto-populate monthly rent and internet bills with one click so logging takes even less time.',
    'in_progress',
    'Great suggestion Priya — recurring templates are queued for our next sprint.',
    `${addDays(today, -6)}T16:40:00.000Z`,
    `${addDays(today, -4)}T10:15:00.000Z`
  );
  insertFeedback.run(
    marcusId,
    'CSV export date formatting on Excel',
    'bug',
    'When I opened the monthly spending CSV in Excel, a couple of category descriptions wrapped awkwardly. Minor issue!',
    'open',
    '',
    `${addDays(today, -2)}T14:05:00.000Z`,
    `${addDays(today, -2)}T14:05:00.000Z`
  );

  return true;
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  const seeded = seedIfNeeded({ force });
  console.log(seeded ? 'Database seeded successfully.' : 'Database already contains data (use --force to reseed).');
}

module.exports = { seedIfNeeded };
