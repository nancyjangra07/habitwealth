import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  Plus,
  PiggyBank,
  CheckCircle2,
  Pencil,
  Trash2,
  Calendar,
  TrendingUp,
  History,
  Settings,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, formatDateShort, todayISO } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';

const GOAL_CATEGORIES = ['Emergency Fund', 'Vacation', 'Home', 'Education', 'Vehicle', 'Tech & Gear', 'Taxes', 'Retirement', 'Other'];
const GOAL_COLORS = ['#0D6E52', '#0E7490', '#1D4ED8', '#D97706', '#7C3AED', '#DC2626'];

export default function GoalsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'USD';

  const [data, setData] = useState({ goals: [], summary: { totalGoals: 0, completedCount: 0, totalTarget: 0, totalSaved: 0, totalRemaining: 0, overallProgress: 0 } });
  const [loading, setLoading] = useState(true);

  const [goalModal, setGoalModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Emergency Fund',
    targetAmount: '',
    currentAmount: '0',
    targetDate: '',
    priority: 'high',
    monthlyContribution: '',
    color: '#0D6E52',
    notes: '',
  });

  const [contribGoal, setContribGoal] = useState(null);
  const [contribForm, setContribForm] = useState({ amount: '', date: todayISO(), note: '', logAsTransaction: true });

  const load = useCallback(async () => {
    try {
      const res = await api('/api/goals');
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    setForm({
      name: '',
      category: 'Emergency Fund',
      targetAmount: '',
      currentAmount: '0',
      targetDate: d.toISOString().slice(0, 10),
      priority: 'high',
      monthlyContribution: '',
      color: '#0D6E52',
      notes: '',
    });
    setGoalModal(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({
      name: g.name,
      category: g.category,
      targetAmount: String(g.targetAmount),
      currentAmount: String(g.currentAmount),
      targetDate: g.targetDate,
      priority: g.priority,
      monthlyContribution: String(g.monthlyContribution || ''),
      color: g.color,
      notes: g.notes || '',
    });
    setGoalModal(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        targetAmount: Number(form.targetAmount),
        currentAmount: Number(form.currentAmount) || 0,
        monthlyContribution: Number(form.monthlyContribution) || 0,
      };
      if (editing) {
        await api(`/api/goals/${editing.id}`, { method: 'PUT', body: payload });
        toast.success('Savings goal updated.');
      } else {
        await api('/api/goals', { method: 'POST', body: payload });
        toast.success('New savings goal created!');
      }
      setGoalModal(false);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/goals/${contribGoal.id}/contribute`, {
        method: 'POST',
        body: {
          ...contribForm,
          amount: Number(contribForm.amount),
        },
      });
      if (res.goal.isCompleted) {
        toast.success(`Goal achieved! "${res.goal.name}" reached 100%!`);
      } else {
        toast.success(`Added ${formatCurrency(contribForm.amount, currency)} to ${contribGoal.name}`);
      }
      setContribGoal(null);
      setContribForm({ amount: '', date: todayISO(), note: '', logAsTransaction: true });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this savings goal?')) return;
    try {
      await api(`/api/goals/${id}`, { method: 'DELETE' });
      toast.success('Goal deleted.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const priorityBadge = (p) => {
    if (p === 'high') return 'bg-rose-50 text-rose-700';
    if (p === 'medium') return 'bg-amber-50 text-amber-700';
    return 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Savings Goals</h2>
          <p className="text-sm text-slate-500">Turn big financial milestones into clear, trackable monthly targets.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/settings" className="btn-secondary">
            <Settings className="h-4 w-4" aria-hidden="true" />
            Filter / Focus Goals
          </Link>
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Savings Goal
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Saved" value={formatCurrency(data.summary.totalSaved, currency)} icon={PiggyBank} accent="brand" subtext={`of ${formatCurrency(data.summary.totalTarget, currency)} target`} />
        <StatCard label="Overall Progress" value={`${data.summary.overallProgress}%`} icon={TrendingUp} accent="sky" subtext={`${formatCurrency(data.summary.totalRemaining, currency)} remaining`} />
        <StatCard label="Active Goals" value={data.summary.totalGoals} icon={Target} accent="indigo" subtext="Tracked simultaneously" />
        <StatCard label="Completed Goals" value={data.summary.completedCount} icon={CheckCircle2} accent="amber" subtext="100% funded milestones" />
      </div>

      {/* Overall Progress Bar */}
      {data.summary.totalTarget > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-bold text-slate-900">Combined Portfolio Goal Progress</span>
            <span className="font-extrabold text-brand-700 tabular-nums">{data.summary.overallProgress}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all duration-500"
              style={{ width: `${Math.min(100, data.summary.overallProgress)}%` }}
            />
          </div>
        </div>
      )}

      {/* Goal Cards Grid */}
      {loading ? (
        <div className="card p-8 text-center text-slate-400">Loading savings goals...</div>
      ) : data.goals.length === 0 ? (
        <div className="card p-12 text-center">
          <Target className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-bold text-slate-900">Create your first savings goal</p>
          <p className="mt-1 text-sm text-slate-500">Start with an emergency fund, vacation plan, or upcoming laptop purchase.</p>
          <button type="button" onClick={openAdd} className="btn-primary mt-4">Add Goal</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {data.goals.map((g) => (
            <div key={g.id} className="card p-6 flex flex-col justify-between transition hover:border-slate-300/90">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      {g.isFocused && (
                        <span className="badge bg-brand-50 text-brand-700">
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" /> Focused
                        </span>
                      )}
                      <span className={`badge capitalize ${priorityBadge(g.priority)}`}>{g.priority} priority</span>
                      <span className="badge bg-slate-100 text-slate-600">{g.category}</span>
                      {g.isCompleted && (
                        <span className="badge bg-brand-100 text-brand-800">
                          <CheckCircle2 className="h-3 w-3" /> Funded
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{g.name}</h3>
                    {g.notes && <p className="mt-0.5 text-xs text-slate-500">{g.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openEdit(g)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(g.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress */}
                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatCurrency(g.currentAmount, currency)}
                      <span className="ml-1.5 text-sm font-medium text-slate-400">
                        / {formatCurrency(g.targetAmount, currency)}
                      </span>
                    </p>
                    <span className="text-sm font-extrabold tabular-nums" style={{ color: g.color }}>
                      {g.progress}%
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, g.progress)}%`, backgroundColor: g.color }}
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> Target: {formatDateShort(g.targetDate)}
                    </span>
                    <span className="tabular-nums">
                      {g.isCompleted
                        ? 'Goal reached!'
                        : g.estimatedMonths
                        ? `~${g.estimatedMonths} mo at ${formatCurrency(g.monthlyContribution, currency)}/mo`
                        : `${formatCurrency(g.remainingAmount, currency)} remaining`}
                    </span>
                  </div>
                </div>

                {/* Recent Contributions */}
                {g.contributions?.length > 0 && (
                  <div className="mt-4 rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1.5">
                      <History className="h-3 w-3" /> Recent Deposits
                    </p>
                    <div className="space-y-1">
                      {g.contributions.slice(0, 2).map((c) => (
                        <div key={c.id} className="flex justify-between text-xs text-slate-600">
                          <span className="truncate">{formatDateShort(c.date)}{c.note ? ` · ${c.note}` : ''}</span>
                          <span className="font-bold text-brand-700 tabular-nums">+{formatCurrency(c.amount, currency)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setContribGoal(g);
                    setContribForm({
                      amount: g.monthlyContribution > 0 ? String(g.monthlyContribution) : '100',
                      date: todayISO(),
                      note: '',
                      logAsTransaction: true,
                    });
                  }}
                  className="btn-primary !py-2"
                >
                  <Plus className="h-4 w-4" />
                  Add Funds
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Goal Modal */}
      <Modal open={goalModal} onClose={() => setGoalModal(false)} title={editing ? 'Edit Savings Goal' : 'Create Savings Goal'}>
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="label">Goal Name</label>
            <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" placeholder="e.g., Emergency Fund" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {GOAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} className="input">
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Target Amount</label>
              <input type="number" required min="1" step="0.01" value={form.targetAmount} onChange={(e) => setForm((f) => ({ ...f, targetAmount: e.target.value }))} className="input tabular-nums" />
            </div>
            <div>
              <label className="label">Current Saved</label>
              <input type="number" min="0" step="0.01" value={form.currentAmount} onChange={(e) => setForm((f) => ({ ...f, currentAmount: e.target.value }))} className="input tabular-nums" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Target Date</label>
              <input type="date" required value={form.targetDate} onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Monthly Contribution Pace</label>
              <input type="number" min="0" step="0.01" value={form.monthlyContribution} onChange={(e) => setForm((f) => ({ ...f, monthlyContribution: e.target.value }))} className="input tabular-nums" placeholder="300" />
            </div>
          </div>
          <div>
            <label className="label">Color</label>
            <div className="flex gap-2">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={`h-8 w-8 rounded-full border-2 transition ${form.color === c ? 'border-slate-900 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="label">Notes (Optional)</label>
            <input type="text" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="input" placeholder="Where is this goal kept?" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGoalModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update Goal' : 'Create Goal'}</button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Contribute to ${contribGoal?.name || ''}`}
        subtitle={`Currently ${formatCurrency(contribGoal?.currentAmount || 0, currency)} of ${formatCurrency(contribGoal?.targetAmount || 0, currency)}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Contribution Amount</label>
              <input type="number" required min="0.01" step="0.01" value={contribForm.amount} onChange={(e) => setContribForm((f) => ({ ...f, amount: e.target.value }))} className="input tabular-nums" />
            </div>
            <div>
              <label className="label">Date</label>
              <input type="date" required value={contribForm.date} onChange={(e) => setContribForm((f) => ({ ...f, date: e.target.value }))} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Note (Optional)</label>
            <input type="text" value={contribForm.note} onChange={(e) => setContribForm((f) => ({ ...f, note: e.target.value }))} className="input" placeholder="e.g., Paycheck auto-save" />
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={contribForm.logAsTransaction}
              onChange={(e) => setContribForm((f) => ({ ...f, logAsTransaction: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Also record as a “Savings Transfer” in Expense Ledger
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setContribGoal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Confirm Deposit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
