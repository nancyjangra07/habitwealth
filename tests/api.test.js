const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret-for-automated-suite-123456789';

const { createApp } = require('../server/index');
const { closeDb } = require('../server/db');

let server;
let baseUrl;
let userToken;
let adminToken;
let createdTxId;
let createdHabitId;
let createdGoalId;
let createdAssetId;
let createdFeedbackId;

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('text/csv') ? await res.text() : await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  closeDb();
});

describe('HabitWealth Full-Stack API', () => {
  it('health endpoint responds ok with hardened security headers', async () => {
    const res = await req('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('content-security-policy'));
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  it('session check returns 200 unauthenticated instead of 401', async () => {
    const res = await req('/api/auth/session');
    assert.equal(res.status, 200);
    assert.equal(res.data.authenticated, false);
    assert.equal(res.data.user, null);
  });

  it('forgot-password validates email and returns non-enumerating 200', async () => {
    const bad = await req('/api/auth/forgot-password', { method: 'POST', body: { email: 'not-an-email' } });
    assert.equal(bad.status, 400);
    const ok = await req('/api/auth/forgot-password', { method: 'POST', body: { email: 'anyone@example.com' } });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.message);
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await req('/api/dashboard');
    assert.equal(res.status, 401);
  });

  it('logs in seeded member account and seeded admin account', async () => {
    const userLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@habitwealth.app', password: 'WealthPass123!' },
    });
    assert.equal(userLogin.status, 200);
    assert.equal(userLogin.data.user.role, 'user');
    userToken = userLogin.data.token;

    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@habitwealth.app', password: 'AdminPass123!' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');
    adminToken = adminLogin.data.token;

    const session = await req('/api/auth/session', { token: userToken });
    assert.equal(session.status, 200);
    assert.equal(session.data.authenticated, true);
    assert.equal(session.data.user.email, 'alex@habitwealth.app');
  });

  it('rejects wrong password on login', async () => {
    const res = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@habitwealth.app', password: 'WrongPassword!' },
    });
    assert.equal(res.status, 401);
  });

  it('registers a new user with validation and starter habits', async () => {
    const bad = await req('/api/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'bad', password: '123' },
    });
    assert.equal(bad.status, 400);

    const good = await req('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Samira Test',
        email: 'samira@example.com',
        password: 'StrongPassword123!',
        currency: 'USD',
        monthlyIncomeTarget: 4000,
        monthlySavingsTarget: 1000,
      },
    });
    assert.equal(good.status, 201);
    assert.equal(good.data.user.email, 'samira@example.com');

    const habits = await req('/api/habits', { token: good.data.token });
    assert.equal(habits.status, 200);
    assert.ok(habits.data.habits.length >= 3);
  });

  it('loads aggregated dashboard metrics', async () => {
    const res = await req('/api/dashboard', { token: userToken });
    assert.equal(res.status, 200);
    assert.ok(res.data.netWorth.value > 0);
    assert.ok(res.data.snapshots.length >= 6);
    assert.ok(res.data.habits.length > 0);
    assert.ok(res.data.insight.title);
  });

  it('supports transactions CRUD, monthly report, and CSV export', async () => {
    const create = await req('/api/transactions', {
      method: 'POST',
      token: userToken,
      body: {
        type: 'expense',
        category: 'Food & Dining',
        title: 'Integration Test Coffee',
        amount: 6.5,
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: 'Credit Card',
      },
    });
    assert.equal(create.status, 201);
    createdTxId = create.data.transaction.id;

    const badAmount = await req('/api/transactions', {
      method: 'POST',
      token: userToken,
      body: {
        type: 'expense',
        category: 'Other',
        title: 'Bad Expense',
        amount: -20,
        date: new Date().toISOString().slice(0, 10),
      },
    });
    assert.equal(badAmount.status, 400);

    const update = await req(`/api/transactions/${createdTxId}`, {
      method: 'PUT',
      token: userToken,
      body: { amount: 8.75, title: 'Integration Test Latte' },
    });
    assert.equal(update.status, 200);
    assert.equal(Number(update.data.transaction.amount), 8.75);

    const csv = await req('/api/transactions/export/csv', { token: userToken });
    assert.equal(csv.status, 200);
    assert.ok(csv.data.includes('Integration Test Latte'));

    const report = await req('/api/transactions/monthly-report', { token: userToken });
    assert.equal(report.status, 200);
    assert.ok(report.data.totalIncome > 0);

    const del = await req(`/api/transactions/${createdTxId}`, { method: 'DELETE', token: userToken });
    assert.equal(del.status, 200);
  });

  it('supports habits CRUD and streak toggle calculation', async () => {
    const create = await req('/api/habits', {
      method: 'POST',
      token: userToken,
      body: {
        name: 'Test Daily Read Finance Book',
        category: 'investing',
        frequency: 'daily',
        targetAmount: 0,
        reminderTime: '20:30',
      },
    });
    assert.equal(create.status, 201);
    createdHabitId = create.data.habit.id;
    assert.equal(create.data.habit.currentStreak, 0);

    const today = new Date().toISOString().slice(0, 10);
    const toggleOn = await req(`/api/habits/${createdHabitId}/toggle`, {
      method: 'POST',
      token: userToken,
      body: { date: today },
    });
    assert.equal(toggleOn.status, 200);
    assert.equal(toggleOn.data.completed, true);
    assert.equal(toggleOn.data.habit.currentStreak, 1);

    const toggleOff = await req(`/api/habits/${createdHabitId}/toggle`, {
      method: 'POST',
      token: userToken,
      body: { date: today },
    });
    assert.equal(toggleOff.data.completed, false);
    assert.equal(toggleOff.data.habit.currentStreak, 0);

    const del = await req(`/api/habits/${createdHabitId}`, { method: 'DELETE', token: userToken });
    assert.equal(del.status, 200);
  });

  it('supports savings goals CRUD and contribution updates', async () => {
    const create = await req('/api/goals', {
      method: 'POST',
      token: userToken,
      body: {
        name: 'Test Emergency Buffer',
        category: 'Emergency Fund',
        targetAmount: 1000,
        currentAmount: 250,
        targetDate: '2027-06-01',
        priority: 'high',
        monthlyContribution: 250,
      },
    });
    assert.equal(create.status, 201);
    createdGoalId = create.data.goal.id;
    assert.equal(create.data.goal.progress, 25);

    const contrib = await req(`/api/goals/${createdGoalId}/contribute`, {
      method: 'POST',
      token: userToken,
      body: { amount: 750, note: 'Reached target!', logAsTransaction: false },
    });
    assert.equal(contrib.status, 200);
    assert.equal(contrib.data.goal.progress, 100);
    assert.equal(contrib.data.goal.isCompleted, true);

    const del = await req(`/api/goals/${createdGoalId}`, { method: 'DELETE', token: userToken });
    assert.equal(del.status, 200);
  });

  it('supports wealth accounts CRUD and updates live net worth snapshot', async () => {
    const beforeWealth = await req('/api/wealth/analytics?range=6M', { token: userToken });
    const startNW = beforeWealth.data.summary.netWorth;

    const add = await req('/api/wealth/accounts', {
      method: 'POST',
      token: userToken,
      body: { name: 'Treasury Bond Test', type: 'asset', category: 'investments', balance: 5000, annualYield: 4.8 },
    });
    assert.equal(add.status, 201);
    createdAssetId = add.data.account.id;

    const afterWealth = await req('/api/wealth/analytics?range=6M', { token: userToken });
    assert.equal(afterWealth.data.summary.netWorth, startNW + 5000);

    await req(`/api/wealth/accounts/${createdAssetId}`, { method: 'DELETE', token: userToken });
  });

  it('persists appearance & alarm preferences and goal focus filtering', async () => {
    const pref = await req('/api/auth/preferences', {
      method: 'PUT',
      token: userToken,
      body: {
        theme: 'dark',
        accentColor: 'ocean',
        density: 'compact',
        alarmEnabled: true,
        alarmSound: true,
        alarmTone: 'bell',
        alarmVolume: 85,
        alarmSnoozeMin: 15,
      },
    });
    assert.equal(pref.status, 200);
    assert.equal(pref.data.user.theme, 'dark');
    assert.equal(pref.data.user.accentColor, 'ocean');
    assert.equal(pref.data.user.alarmTone, 'bell');
    assert.equal(pref.data.user.alarmVolume, 85);

    const allGoals = await req('/api/goals?includeArchived=true', { token: userToken });
    assert.ok(allGoals.data.goals.length >= 2);
    const keepId = allGoals.data.goals[0].id;

    const filterRes = await req('/api/goals/preferences', {
      method: 'PUT',
      token: userToken,
      body: { activeGoalIds: [keepId], focusedGoalIds: [keepId] },
    });
    assert.equal(filterRes.status, 200);

    const activeOnly = await req('/api/goals', { token: userToken });
    assert.equal(activeOnly.data.goals.length, 1);
    assert.equal(activeOnly.data.goals[0].id, keepId);
    assert.equal(activeOnly.data.goals[0].isFocused, true);

    const archivedIncluded = await req('/api/goals?includeArchived=true', { token: userToken });
    assert.equal(archivedIncluded.data.goals.length, allGoals.data.goals.length);

    // Restore defaults for subsequent tests
    await req('/api/goals/preferences', {
      method: 'PUT',
      token: userToken,
      body: {
        activeGoalIds: allGoals.data.goals.map((g) => g.id),
        focusedGoalIds: allGoals.data.goals.map((g) => g.id),
      },
    });
  });

  it('enforces RBAC on admin routes and allows admin triage of feedback', async () => {
    const forbidden = await req('/api/admin/overview', { token: userToken });
    assert.equal(forbidden.status, 403);

    const fb = await req('/api/feedback', {
      method: 'POST',
      token: userToken,
      body: {
        subject: 'Dark mode request',
        category: 'feature',
        message: 'Would love an optional dark theme for evening budget check-ins.',
      },
    });
    assert.equal(fb.status, 201);
    createdFeedbackId = fb.data.item.id;

    const ov = await req('/api/admin/overview', { token: adminToken });
    assert.equal(ov.status, 200);
    assert.ok(ov.data.kpis.totalUsers >= 4);

    const triage = await req(`/api/admin/feedback/${createdFeedbackId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'resolved', adminResponse: 'Added to our Phase 2 roadmap!' },
    });
    assert.equal(triage.status, 200);
    assert.equal(triage.data.item.status, 'resolved');

    const report = await req('/api/admin/export/report', { token: adminToken });
    assert.equal(report.status, 200);
    assert.ok(report.data.includes('alex@habitwealth.app'));
  });
});
