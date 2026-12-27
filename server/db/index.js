const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

let dbInstance = null;

function resolveDbPath() {
  const configured = process.env.DB_PATH || path.join('server', 'data', 'habitwealth.sqlite');
  if (configured === ':memory:') return ':memory:';
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function initSchema(db) {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      phone TEXT DEFAULT '',
      occupation TEXT DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'USD',
      monthly_income_target REAL NOT NULL DEFAULT 0,
      monthly_savings_target REAL NOT NULL DEFAULT 0,
      risk_profile TEXT NOT NULL DEFAULT 'moderate' CHECK (risk_profile IN ('conservative', 'moderate', 'growth')),
      primary_goal TEXT DEFAULT '',
      reminders_enabled INTEGER NOT NULL DEFAULT 1,
      avatar_color TEXT NOT NULL DEFAULT '#0D6E52',
      created_at TEXT NOT NULL,
      last_active_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      target_amount REAL NOT NULL CHECK (target_amount > 0),
      current_amount REAL NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
      target_date TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
      monthly_contribution REAL NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '#0D6E52',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goal_contributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount REAL NOT NULL CHECK (amount > 0),
      date TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      date TEXT NOT NULL,
      payment_method TEXT DEFAULT 'Debit Card',
      notes TEXT DEFAULT '',
      goal_id INTEGER NULL REFERENCES savings_goals(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS habits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'saving',
      frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly')),
      target_amount REAL NOT NULL DEFAULT 0,
      reminder_time TEXT DEFAULT '09:00',
      reminder_enabled INTEGER NOT NULL DEFAULT 1,
      color TEXT NOT NULL DEFAULT '#0D6E52',
      is_challenge INTEGER NOT NULL DEFAULT 0,
      challenge_target_days INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS habit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      period_key TEXT NOT NULL,
      completed_date TEXT NOT NULL,
      value REAL NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(habit_id, period_key)
    );

    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('asset', 'liability')),
      category TEXT NOT NULL,
      balance REAL NOT NULL CHECK (balance >= 0),
      annual_yield REAL NOT NULL DEFAULT 0,
      institution TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS net_worth_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      total_assets REAL NOT NULL,
      total_liabilities REAL NOT NULL,
      net_worth REAL NOT NULL,
      total_savings REAL NOT NULL DEFAULT 0,
      total_investments REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, month)
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'feedback' CHECK (category IN ('feedback', 'bug', 'feature', 'complaint')),
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
      admin_response TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date DESC);
    CREATE INDEX IF NOT EXISTS idx_habit_logs_habit ON habit_logs(habit_id, period_key);
    CREATE INDEX IF NOT EXISTS idx_goals_user ON savings_goals(user_id);
    CREATE INDEX IF NOT EXISTS idx_assets_user ON assets(user_id);
    CREATE INDEX IF NOT EXISTS idx_snapshots_user_month ON net_worth_snapshots(user_id, month);
  `);

  // Safe additive migrations for existing SQLite databases
  const addColumnIfMissing = (table, column, definition) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  addColumnIfMissing('users', 'theme', "TEXT NOT NULL DEFAULT 'light'");
  addColumnIfMissing('users', 'accent_color', "TEXT NOT NULL DEFAULT 'emerald'");
  addColumnIfMissing('users', 'density', "TEXT NOT NULL DEFAULT 'comfortable'");
  addColumnIfMissing('users', 'alarm_enabled', 'INTEGER NOT NULL DEFAULT 1');
  addColumnIfMissing('users', 'alarm_sound', 'INTEGER NOT NULL DEFAULT 1');
  addColumnIfMissing('users', 'alarm_tone', "TEXT NOT NULL DEFAULT 'chime'");
  addColumnIfMissing('users', 'alarm_volume', 'INTEGER NOT NULL DEFAULT 70');
  addColumnIfMissing('users', 'alarm_snooze_min', 'INTEGER NOT NULL DEFAULT 10');

  addColumnIfMissing('savings_goals', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  addColumnIfMissing('savings_goals', 'is_focused', 'INTEGER NOT NULL DEFAULT 1');
}

function getDb() {
  if (!dbInstance) {
    const dbPath = resolveDbPath();
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    dbInstance = new DatabaseSync(dbPath);
    initSchema(dbInstance);
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function recordCurrentSnapshot(db, userId, month) {
  const rows = db.prepare('SELECT type, category, balance FROM assets WHERE user_id = ?').all(userId);
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalSavings = 0;
  let totalInvestments = 0;

  for (const r of rows) {
    if (r.type === 'asset') {
      totalAssets += Number(r.balance);
      if (r.category === 'cash' || r.category === 'savings') {
        totalSavings += Number(r.balance);
      }
      if (['investments', 'retirement', 'crypto'].includes(r.category)) {
        totalInvestments += Number(r.balance);
      }
    } else {
      totalLiabilities += Number(r.balance);
    }
  }

  const netWorth = Math.round((totalAssets - totalLiabilities) * 100) / 100;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO net_worth_snapshots (user_id, month, total_assets, total_liabilities, net_worth, total_savings, total_investments, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, month) DO UPDATE SET
      total_assets = excluded.total_assets,
      total_liabilities = excluded.total_liabilities,
      net_worth = excluded.net_worth,
      total_savings = excluded.total_savings,
      total_investments = excluded.total_investments,
      created_at = excluded.created_at
  `).run(
    userId,
    month,
    Math.round(totalAssets * 100) / 100,
    Math.round(totalLiabilities * 100) / 100,
    netWorth,
    Math.round(totalSavings * 100) / 100,
    Math.round(totalInvestments * 100) / 100,
    now
  );

  return { totalAssets, totalLiabilities, netWorth, totalSavings, totalInvestments };
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    phone: row.phone || '',
    occupation: row.occupation || '',
    currency: row.currency || 'USD',
    monthlyIncomeTarget: Number(row.monthly_income_target || 0),
    monthlySavingsTarget: Number(row.monthly_savings_target || 0),
    riskProfile: row.risk_profile || 'moderate',
    primaryGoal: row.primary_goal || '',
    remindersEnabled: Boolean(row.reminders_enabled),
    theme: row.theme || 'light',
    accentColor: row.accent_color || 'emerald',
    density: row.density || 'comfortable',
    alarmEnabled: row.alarm_enabled === undefined ? true : Boolean(row.alarm_enabled),
    alarmSound: row.alarm_sound === undefined ? true : Boolean(row.alarm_sound),
    alarmTone: row.alarm_tone || 'chime',
    alarmVolume: row.alarm_volume === undefined ? 70 : Number(row.alarm_volume),
    alarmSnoozeMin: row.alarm_snooze_min === undefined ? 10 : Number(row.alarm_snooze_min),
    avatarColor: row.avatar_color || '#0D6E52',
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
  };
}

module.exports = {
  getDb,
  closeDb,
  recordCurrentSnapshot,
  sanitizeUser,
};
