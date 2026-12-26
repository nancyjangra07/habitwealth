import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Landmark,
  CreditCard,
  PiggyBank,
  Plus,
  Pencil,
  Trash2,
  Calculator,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, formatMonthLabel, CHART_COLORS } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'USD';

  const [range, setRange] = useState('6M');
  const [meta, setMeta] = useState({ assetCategories: [], liabilityCategories: [] });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    type: 'asset',
    category: 'investments',
    balance: '',
    annualYield: '',
    institution: '',
    notes: '',
  });

  // Compound Wealth Projection Calculator state
  const [projMonthly, setProjMonthly] = useState(800);
  const [projRate, setProjRate] = useState(8);
  const [projYears, setProjYears] = useState(10);

  useEffect(() => {
    api('/api/wealth/meta').then(setMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await api(`/api/wealth/analytics?range=${range}`);
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const projection = useMemo(() => {
    const start = Math.max(0, data?.summary?.netWorth || 0);
    const r = projRate / 100 / 12;
    const series = [];
    let balance = start;
    let contributed = start;
    for (let yr = 0; yr <= projYears; yr += 1) {
      series.push({
        year: yr === 0 ? 'Now' : `Yr ${yr}`,
        projected: Math.round(balance),
        contributed: Math.round(contributed),
      });
      for (let m = 0; m < 12; m += 1) {
        balance = balance * (1 + r) + projMonthly;
        contributed += projMonthly;
      }
    }
    return {
      series,
      finalValue: series[series.length - 1]?.projected || 0,
      totalContributed: series[series.length - 1]?.contributed || 0,
      growthEarned: Math.max(0, (series[series.length - 1]?.projected || 0) - (series[series.length - 1]?.contributed || 0)),
    };
  }, [data?.summary?.netWorth, projMonthly, projRate, projYears]);

  const openAdd = (type = 'asset') => {
    setEditing(null);
    setForm({
      name: '',
      type,
      category: type === 'asset' ? 'investments' : 'student_loan',
      balance: '',
      annualYield: '',
      institution: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (acc) => {
    setEditing(acc);
    setForm({
      name: acc.name,
      type: acc.type,
      category: acc.category,
      balance: String(acc.balance),
      annualYield: String(acc.annual_yield || ''),
      institution: acc.institution || '',
      notes: acc.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        balance: Number(form.balance),
        annualYield: Number(form.annualYield) || 0,
      };
      if (editing) {
        await api(`/api/wealth/accounts/${editing.id}`, { method: 'PUT', body: payload });
        toast.success('Account balance updated.');
      } else {
        await api('/api/wealth/accounts', { method: 'POST', body: payload });
        toast.success(`${form.type === 'asset' ? 'Asset' : 'Liability'} added.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this account from your net worth tracker?')) return;
    try {
      await api(`/api/wealth/accounts/${id}`, { method: 'DELETE' });
      toast.success('Account removed.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading || !data) {
    return <div className="card p-10 text-center text-slate-400">Loading wealth analytics...</div>;
  }

  const assets = data.accounts.filter((a) => a.type === 'asset');
  const liabilities = data.accounts.filter((a) => a.type === 'liability');
  const categories = form.type === 'asset' ? meta.assetCategories : meta.liabilityCategories;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Wealth &amp; Net Worth Analytics</h2>
          <p className="text-sm text-slate-500">Monitor assets, investments, liabilities, cash flow, and future compounding.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1">
            {['3M', '6M', '1Y', 'ALL'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  range === r ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => openAdd('liability')} className="btn-secondary">
            <Plus className="h-4 w-4" />
            Add Liability
          </button>
          <button type="button" onClick={() => openAdd('asset')} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Asset
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Net Worth"
          value={formatCurrency(data.summary.netWorth, currency)}
          icon={TrendingUp}
          accent="brand"
          trend={{
            positive: data.summary.netWorthChange >= 0,
            label: `${data.summary.netWorthChange >= 0 ? '+' : ''}${data.summary.netWorthChangePct}%`,
          }}
          subtext={`${range} period change`}
        />
        <StatCard label="Total Assets" value={formatCurrency(data.summary.totalAssets, currency)} icon={Landmark} accent="sky" subtext={`${assets.length} asset accounts`} />
        <StatCard label="Total Investments" value={formatCurrency(data.summary.totalInvestments, currency)} icon={PiggyBank} accent="indigo" subtext={`Cash/Savings: ${formatCurrency(data.summary.totalSavings, currency, { compact: true })}`} />
        <StatCard label="Total Liabilities" value={formatCurrency(data.summary.totalLiabilities, currency)} icon={CreditCard} accent="rose" subtext={`Debt/Asset ratio: ${data.summary.debtToAssetRatio}%`} />
      </div>

      {/* Net Worth & Allocation Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <h3 className="text-base font-bold text-slate-900">Net Worth Growth Over Time</h3>
          <p className="text-xs text-slate-500 mb-4">Comparing total assets, liabilities, and net worth</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.snapshots.map((s) => ({ ...s, label: formatMonthLabel(s.month) }))}>
                <defs>
                  <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D6E52" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0D6E52" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatCurrency(v, currency, { compact: true })} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} width={64} />
                <Tooltip formatter={(val) => formatCurrency(val, currency)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="totalAssets" name="Assets" stroke="#0E7490" strokeWidth={2} fillOpacity={0} />
                <Area type="monotone" dataKey="netWorth" name="Net Worth" stroke="#0D6E52" strokeWidth={2.8} fill="url(#netWorthFill)" />
                <Area type="monotone" dataKey="totalLiabilities" name="Liabilities" stroke="#DC2626" strokeWidth={1.8} fillOpacity={0} strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900">Asset Allocation</h3>
          <p className="text-xs text-slate-500 mb-4">Diversification across asset classes</p>
          {data.allocation.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">Add assets to view allocation.</p>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.allocation} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={3}>
                      {data.allocation.map((entry, idx) => (
                        <Cell key={entry.key} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(v, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2">
                {data.allocation.map((a, idx) => (
                  <div key={a.key} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                      {a.name}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {a.percentage}% <span className="text-slate-400 font-normal">({formatCurrency(a.value, currency, { compact: true })})</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Income vs Expense vs Savings */}
      <div className="card p-6">
        <h3 className="text-base font-bold text-slate-900">Monthly Cash Flow Comparison</h3>
        <p className="text-xs text-slate-500 mb-4">Income vs expenses and resulting monthly savings</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.cashFlowSeries.map((c) => ({ ...c, label: formatMonthLabel(c.month) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => formatCurrency(v, currency, { compact: true })} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} width={64} />
              <Tooltip formatter={(val) => formatCurrency(val, currency)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Income" fill="#0D6E52" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="Expenses" fill="#F43F5E" radius={[6, 6, 0, 0]} />
              <Bar dataKey="savings" name="Net Saved" fill="#0E7490" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Assets & Liabilities Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[
          { title: 'Assets & Investments', items: assets, tone: 'text-brand-700', type: 'asset' },
          { title: 'Liabilities & Debts', items: liabilities, tone: 'text-rose-700', type: 'liability' },
        ].map((group) => (
          <div key={group.title} className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">{group.title}</h3>
              <button type="button" onClick={() => openAdd(group.type)} className="text-xs font-semibold text-brand-700 hover:underline">
                + Add
              </button>
            </div>
            {group.items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No {group.type} accounts tracked yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {group.items.map((acc) => (
                  <div key={acc.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{acc.name}</p>
                      <p className="text-xs text-slate-500">
                        {acc.institution || acc.category}
                        {acc.annual_yield > 0 ? ` · ${acc.annual_yield}% ${group.type === 'asset' ? 'APY/Est.' : 'APR'}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-bold tabular-nums ${group.tone}`}>
                        {formatCurrency(acc.balance, currency)}
                      </span>
                      <button type="button" onClick={() => openEdit(acc)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDelete(acc.id)} className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Compound Wealth Growth Simulator */}
      <div className="card p-6 bg-gradient-to-br from-white to-brand-50/30">
        <div className="flex items-center gap-2 mb-1">
          <Calculator className="h-5 w-5 text-brand-600" />
          <h3 className="text-base font-bold text-slate-900">Compound Wealth Growth Simulator</h3>
        </div>
        <p className="text-xs text-slate-500 mb-5">
          Illustrative projection starting from your current net worth ({formatCurrency(Math.max(0, data.summary.netWorth), currency)}).
        </p>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-slate-600">Monthly Contribution</span>
                <span className="text-brand-700 tabular-nums">{formatCurrency(projMonthly, currency)}/mo</span>
              </div>
              <input type="range" min="100" max="5000" step="50" value={projMonthly} onChange={(e) => setProjMonthly(Number(e.target.value))} className="w-full accent-brand-600" />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-slate-600">Expected Annual Return</span>
                <span className="text-brand-700 tabular-nums">{projRate}%</span>
              </div>
              <input type="range" min="2" max="14" step="0.5" value={projRate} onChange={(e) => setProjRate(Number(e.target.value))} className="w-full accent-brand-600" />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-slate-600">Time Horizon</span>
                <span className="text-brand-700 tabular-nums">{projYears} years</span>
              </div>
              <input type="range" min="3" max="30" step="1" value={projYears} onChange={(e) => setProjYears(Number(e.target.value))} className="w-full accent-brand-600" />
            </div>

            <div className="rounded-2xl bg-slate-900 p-4 text-white space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-brand-300 font-semibold">Projected Wealth in {projYears} Years</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatCurrency(projection.finalValue, currency)}</p>
              <div className="flex justify-between text-xs text-slate-300 pt-1 border-t border-white/10">
                <span>Contributed: {formatCurrency(projection.totalContributed, currency, { compact: true })}</span>
                <span className="text-brand-300">Growth: +{formatCurrency(projection.growthEarned, currency, { compact: true })}</span>
              </div>
            </div>
          </div>

          <div className="h-64 lg:col-span-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatCurrency(v, currency, { compact: true })} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} width={68} />
                <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="projected" name="Projected Value" stroke="#0D6E52" strokeWidth={2.5} fill="#D2EFE2" fillOpacity={0.7} />
                <Area type="monotone" dataKey="contributed" name="Total Contributed" stroke="#475569" strokeWidth={1.8} fill="#E2E8F0" fillOpacity={0.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Add/Edit Asset or Liability Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Account' : `Add ${form.type === 'asset' ? 'Asset' : 'Liability'}`}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['asset', 'liability'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: t, category: t === 'asset' ? 'investments' : 'student_loan' }))}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${form.type === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <div>
            <label className="label">Account Name</label>
            <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" placeholder="e.g., S&P 500 Index ETF" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current Balance</label>
              <input type="number" required min="0" step="0.01" value={form.balance} onChange={(e) => setForm((f) => ({ ...f, balance: e.target.value }))} className="input tabular-nums" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Institution (Optional)</label>
              <input type="text" value={form.institution} onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))} className="input" placeholder="Vanguard, Fidelity, Ally..." />
            </div>
            <div>
              <label className="label">{form.type === 'asset' ? 'Annual Yield / Est. Return (%)' : 'Interest Rate APR (%)'}</label>
              <input type="number" step="0.01" value={form.annualYield} onChange={(e) => setForm((f) => ({ ...f, annualYield: e.target.value }))} className="input tabular-nums" placeholder="4.5" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update Account' : 'Save Account'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
