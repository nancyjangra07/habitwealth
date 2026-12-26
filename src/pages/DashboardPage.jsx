import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  ArrowDownRight,
  Flame,
  Target,
  Wallet,
  Sparkles,
  CheckCircle2,
  Circle,
  ChevronRight,
  PiggyBank,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, formatMonthLabel, formatMonthLong, formatDateShort, todayISO, CHART_COLORS } from '../lib/format';
import StatCard from '../components/ui/StatCard';

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const currency = user?.currency || 'USD';

  const load = useCallback(async () => {
    try {
      const res = await api('/api/dashboard');
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener('hw:data-updated', handler);
    return () => window.removeEventListener('hw:data-updated', handler);
  }, [load]);

  const toggleHabit = async (habitId) => {
    try {
      const res = await api(`/api/habits/${habitId}/toggle`, {
        method: 'POST',
        body: { date: todayISO() },
      });
      toast.success(res.completed ? 'Habit completed! Streak grew.' : 'Habit unchecked.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  const nwPositive = data.netWorth.momDelta >= 0;

  return (
    <div className="space-y-6">
      {/* Greeting & Insight Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 p-6 sm:p-8 text-white shadow-soft">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #39AC7E 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">
              {formatMonthLong(data.month)} Overview
            </p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]}
            </h2>
            <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <div>
                <p className="text-xs text-slate-400">Total Net Worth</p>
                <p className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
                  {formatCurrency(data.netWorth.value, currency)}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  nwPositive ? 'bg-brand-500/20 text-brand-200' : 'bg-rose-500/20 text-rose-200'
                }`}
              >
                {nwPositive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {nwPositive ? '+' : ''}
                {formatCurrency(data.netWorth.momDelta, currency)} ({data.netWorth.momPct}%) vs last month
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-5 text-xs text-slate-300">
              <span>
                Assets: <strong className="text-white tabular-nums">{formatCurrency(data.netWorth.totalAssets, currency)}</strong>
              </span>
              <span>
                Liabilities: <strong className="text-white tabular-nums">{formatCurrency(data.netWorth.totalLiabilities, currency)}</strong>
              </span>
              <span>
                Investments: <strong className="text-white tabular-nums">{formatCurrency(data.netWorth.totalInvestments, currency)}</strong>
              </span>
            </div>
          </div>

          <div className="max-w-md rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-amber-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              <p className="text-xs font-bold uppercase tracking-wide">Wealth Habit Insight</p>
            </div>
            <p className="mt-1.5 text-sm font-bold text-white">{data.insight.title}</p>
            <p className="mt-1 text-xs text-slate-200/90 leading-relaxed">{data.insight.message}</p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Monthly Cash Flow"
          value={formatCurrency(data.cashFlow.monthlySavings, currency)}
          icon={Wallet}
          accent="brand"
          trend={{
            positive: data.cashFlow.savingsRate >= 0,
            label: `${data.cashFlow.savingsRate}% saved`,
          }}
          subtext={`Income ${formatCurrency(data.cashFlow.monthlyIncome, currency, { compact: true })}`}
        />
        <StatCard
          label="Best Active Streak"
          value={`${data.habitSummary.bestStreak} periods`}
          icon={Flame}
          accent="amber"
          subtext={`${data.habitSummary.avgHabitRate}% avg completion rate`}
        />
        <StatCard
          label="Today’s Habits"
          value={`${data.habitSummary.completedTodayCount} / ${data.habitSummary.totalHabits}`}
          icon={CheckCircle2}
          accent="sky"
          subtext={
            data.habitSummary.dueCount > 0
              ? `${data.habitSummary.dueCount} reminder${data.habitSummary.dueCount > 1 ? 's' : ''} due`
              : 'Every habit complete!'
          }
        />
        <StatCard
          label="Savings Goals"
          value={`${data.goalsSummary.overallProgress}%`}
          icon={PiggyBank}
          accent="indigo"
          subtext={`${formatCurrency(data.goalsSummary.totalSaved, currency, { compact: true })} of ${formatCurrency(data.goalsSummary.totalTarget, currency, { compact: true })}`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Net Worth Trend */}
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Net Worth Growth Trend</h3>
              <p className="text-xs text-slate-500">Assets minus liabilities over recent months</p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-brand-700 hover:underline inline-flex items-center gap-0.5">
              Full Analytics <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.snapshots.map((s) => ({ ...s, label: formatMonthLabel(s.month) }))}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D6E52" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0D6E52" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCurrency(v, currency, { compact: true })}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(value, currency), 'Net Worth']}
                  contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="netWorth" stroke="#0D6E52" strokeWidth={2.5} fill="url(#nwGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Spending Donut */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Spending Breakdown</h3>
              <p className="text-xs text-slate-500">Top categories this month</p>
            </div>
            <Link to="/expenses" className="text-xs font-semibold text-brand-700 hover:underline">
              Details
            </Link>
          </div>
          {data.spendingBreakdown.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-center text-sm text-slate-400">
              No expenses recorded this month yet.
            </div>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.spendingBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {data.spendingBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-2">
                {data.spendingBreakdown.slice(0, 4).map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-600 truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(c.value, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Habits Check-in, Savings Goals, Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Daily Habits */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Financial Habits</h3>
            <Link to="/habits" className="text-xs font-semibold text-brand-700 hover:underline">
              Manage
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.habits.length === 0 ? (
              <p className="text-sm text-slate-400">No habits yet. Create your first saving habit!</p>
            ) : (
              data.habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => toggleHabit(h.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    h.completedCurrent
                      ? 'border-brand-200 bg-brand-50/50'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  {h.completedCurrent ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-300" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        h.completedCurrent ? 'text-brand-800 line-through decoration-brand-400/70' : 'text-slate-900'
                      }`}
                    >
                      {h.name}
                    </p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {h.frequency} · {h.completionRate}% rate
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 tabular-nums">
                    <Flame className="h-3 w-3" />
                    {h.currentStreak}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Savings Goals Preview */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Active Savings Goals</h3>
            <Link to="/goals" className="text-xs font-semibold text-brand-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-4">
            {data.goals.length === 0 ? (
              <p className="text-sm text-slate-400">Set your first emergency fund or vacation goal.</p>
            ) : (
              data.goals.map((g) => (
                <div key={g.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 shrink-0" style={{ color: g.color }} />
                      {g.name}
                    </span>
                    <span className="text-xs font-bold text-slate-700 tabular-nums">{g.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, g.progress)}%`, backgroundColor: g.color }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{formatCurrency(g.currentAmount, currency)} saved</span>
                    <span>Goal {formatCurrency(g.targetAmount, currency)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Transactions</h3>
            <Link to="/expenses" className="text-xs font-semibold text-brand-700 hover:underline">
              See All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentTransactions.length === 0 ? (
              <p className="text-sm text-slate-400 py-4">No transactions recorded yet.</p>
            ) : (
              data.recentTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{tx.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {tx.category} · {formatDateShort(tx.date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      tx.type === 'income' ? 'text-brand-600' : 'text-slate-900'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
