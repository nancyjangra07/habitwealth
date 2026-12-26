import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Plus,
  Download,
  Search,
  Pencil,
  Trash2,
  ArrowUpCircle,
  ArrowDownCircle,
  Wallet,
  Percent,
  FileBarChart2,
} from 'lucide-react';
import { api, downloadTextFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, formatDateShort, currentMonthISO, todayISO, CHART_COLORS } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';

const PAYMENT_METHODS = ['Debit Card', 'Credit Card', 'Bank Transfer', 'Direct Deposit', 'Auto-Pay', 'Cash', 'UPI'];

export default function ExpensesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(currentMonthISO());
  const [typeFilter, setTypeFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [meta, setMeta] = useState({ expenseCategories: [], incomeCategories: [] });
  const [data, setData] = useState({ transactions: [], summary: { totalIncome: 0, totalExpense: 0, netCashFlow: 0, savingsRate: 0, count: 0 }, breakdown: [] });
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    type: 'expense',
    title: '',
    category: 'Food & Dining',
    amount: '',
    date: todayISO(),
    paymentMethod: 'Debit Card',
    notes: '',
  });
  const [reportOpen, setReportOpen] = useState(false);
  const [reportData, setReportData] = useState(null);

  useEffect(() => {
    api('/api/transactions/meta').then(setMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (month) qs.set('month', month);
      if (typeFilter !== 'all') qs.set('type', typeFilter);
      if (catFilter !== 'all') qs.set('category', catFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await api(`/api/transactions?${qs.toString()}`);
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, typeFilter, catFilter, search, toast]);

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener('hw:data-updated', handler);
    return () => window.removeEventListener('hw:data-updated', handler);
  }, [load]);

  const openAdd = (defaultType = 'expense') => {
    setEditing(null);
    setForm({
      type: defaultType,
      title: '',
      category: defaultType === 'income' ? (meta.incomeCategories[0] || 'Salary') : (meta.expenseCategories[0] || 'Food & Dining'),
      amount: '',
      date: todayISO(),
      paymentMethod: defaultType === 'income' ? 'Direct Deposit' : 'Debit Card',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (tx) => {
    setEditing(tx);
    setForm({
      type: tx.type,
      title: tx.title,
      category: tx.category,
      amount: String(tx.amount),
      date: tx.date,
      paymentMethod: tx.payment_method || 'Debit Card',
      notes: tx.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/api/transactions/${editing.id}`, {
          method: 'PUT',
          body: { ...form, amount: Number(form.amount) },
        });
        toast.success('Transaction updated.');
      } else {
        await api('/api/transactions', {
          method: 'POST',
          body: { ...form, amount: Number(form.amount) },
        });
        toast.success(`Logged ${form.type}: ${form.title}`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try {
      await api(`/api/transactions/${id}`, { method: 'DELETE' });
      toast.success('Transaction deleted.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExport = async () => {
    try {
      const csv = await api(`/api/transactions/export/csv${month ? `?month=${month}` : ''}`);
      downloadTextFile(csv, `habitwealth-transactions-${month || 'all'}.csv`);
      toast.success('CSV report downloaded.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openMonthlyReport = async () => {
    try {
      const rep = await api(`/api/transactions/monthly-report?month=${month || currentMonthISO()}`);
      setReportData(rep);
      setReportOpen(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const allCategories = [...new Set([...(meta.expenseCategories || []), ...(meta.incomeCategories || [])])];
  const formCategories = form.type === 'income' ? meta.incomeCategories : meta.expenseCategories;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Income &amp; Expense Ledger</h2>
          <p className="text-sm text-slate-500">Log income sources, categorize spending, and generate monthly reports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openMonthlyReport} className="btn-secondary">
            <FileBarChart2 className="h-4 w-4" />
            Monthly Report
          </button>
          <button type="button" onClick={handleExport} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button type="button" onClick={() => openAdd('income')} className="btn-secondary text-brand-700 border-brand-200 hover:bg-brand-50">
            <Plus className="h-4 w-4" />
            Add Income
          </button>
          <button type="button" onClick={() => openAdd('expense')} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Income" value={formatCurrency(data.summary.totalIncome, currency)} icon={ArrowUpCircle} accent="brand" subtext={month || 'All months'} />
        <StatCard label="Total Expenses" value={formatCurrency(data.summary.totalExpense, currency)} icon={ArrowDownCircle} accent="rose" subtext={`${data.summary.count} records`} />
        <StatCard
          label="Net Cash Flow"
          value={formatCurrency(data.summary.netCashFlow, currency)}
          icon={Wallet}
          accent={data.summary.netCashFlow >= 0 ? 'sky' : 'rose'}
          subtext={data.summary.netCashFlow >= 0 ? 'Surplus available' : 'Deficit this period'}
        />
        <StatCard label="Savings Rate" value={`${data.summary.savingsRate}%`} icon={Percent} accent="amber" subtext="Target: 20%+ monthly" />
      </div>

      {/* Filters + Category Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search title, category, notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-9"
              />
            </div>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="input w-auto"
            />
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input w-auto">
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="input w-auto">
              <option value="all">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-3">Date</th>
                  <th className="py-3 pr-3">Description</th>
                  <th className="py-3 pr-3">Category</th>
                  <th className="py-3 pr-3 hidden sm:table-cell">Method</th>
                  <th className="py-3 pr-3 text-right">Amount</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-400">Loading transactions...</td></tr>
                ) : data.transactions.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">No transactions match these filters.</td></tr>
                ) : (
                  data.transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 pr-3 text-xs text-slate-500 whitespace-nowrap">{formatDateShort(tx.date)}</td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{tx.title}</p>
                        {tx.notes && <p className="text-xs text-slate-400 truncate max-w-[220px]">{tx.notes}</p>}
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`badge ${tx.type === 'income' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-700'}`}>
                          {tx.category}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500 hidden sm:table-cell">{tx.payment_method}</td>
                      <td className={`py-3 pr-3 text-right font-bold tabular-nums whitespace-nowrap ${tx.type === 'income' ? 'text-brand-600' : 'text-slate-900'}`}>
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => openEdit(tx)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(tx.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Category Breakdown Card */}
        <div className="card p-5">
          <h3 className="text-base font-bold text-slate-900">Expense Breakdown</h3>
          <p className="text-xs text-slate-500 mb-4">By category for selected period</p>
          {data.breakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">Add expenses to view breakdown.</p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.breakdown.slice(0, 6)} layout="vertical" margin={{ left: 0, right: 12 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                    <Bar dataKey="amount" radius={[0, 8, 8, 0]}>
                      {data.breakdown.slice(0, 6).map((b, i) => (
                        <Cell key={b.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2.5">
                {data.breakdown.map((b, i) => (
                  <div key={b.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      {b.name}
                    </span>
                    <span className="tabular-nums text-slate-900 font-semibold">
                      {formatCurrency(b.amount, currency)} <span className="text-slate-400 font-normal">({b.percentage}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Transaction' : `Add ${form.type === 'income' ? 'Income' : 'Expense'}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['expense', 'income'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    type: t,
                    category: (t === 'income' ? meta.incomeCategories : meta.expenseCategories)[0] || 'Other',
                  }))
                }
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  form.type === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div>
            <label className="label">Title / Description</label>
            <input type="text" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="input" placeholder="e.g., Trader Joe’s Groceries" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Amount</label>
              <input type="number" required min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="input tabular-nums" />
            </div>
            <div>
              <label className="label">Date</label>
              <input type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="input" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {formCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Payment Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))} className="input">
                {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notes (Optional)</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="input" placeholder="Add context for your monthly review..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update' : 'Save Record'}</button>
          </div>
        </form>
      </Modal>

      {/* Monthly Spending Report Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Monthly Spending Report — ${reportData?.month || month}`}
        subtitle="Generated live from your tracked income & expense entries."
        size="lg"
      >
        {reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-brand-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-brand-700">Income</p>
                <p className="mt-1 text-lg font-extrabold text-brand-900 tabular-nums">{formatCurrency(reportData.totalIncome, currency)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-rose-700">Expenses</p>
                <p className="mt-1 text-lg font-extrabold text-rose-900 tabular-nums">{formatCurrency(reportData.totalExpense, currency)}</p>
              </div>
              <div className="rounded-xl bg-slate-100 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Net Saved</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">{formatCurrency(reportData.netSavings, currency)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-amber-700">Savings Rate</p>
                <p className="mt-1 text-lg font-extrabold text-amber-900 tabular-nums">{reportData.savingsRate}%</p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Category Allocation</h4>
              <div className="space-y-2">
                {reportData.topCategories.map((c) => (
                  <div key={c.category}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700">{c.category}</span>
                      <span className="tabular-nums text-slate-900 font-bold">{formatCurrency(c.amount, currency)} ({c.share}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, c.share)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={handleExport} className="btn-secondary">
                <Download className="h-4 w-4" />
                Download CSV
              </button>
              <button type="button" onClick={() => window.print()} className="btn-primary">
                Print Report
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
