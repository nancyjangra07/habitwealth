import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Flame,
  Plus,
  CheckCircle2,
  Circle,
  Bell,
  Trophy,
  Trash2,
  Pencil,
  CalendarDays,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, todayISO } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';

const HABIT_CATEGORIES = [
  { key: 'saving', label: 'Saving' },
  { key: 'budgeting', label: 'Budgeting' },
  { key: 'investing', label: 'Investing' },
  { key: 'spending', label: 'Smart Spending' },
];

const HABIT_COLORS = ['#0D6E52', '#0E7490', '#D97706', '#4F46E5', '#DC2626', '#7C3AED'];

export default function HabitsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'USD';

  const [data, setData] = useState({ habits: [], summary: { totalHabits: 0, completedCurrent: 0, dueCurrent: 0, avgCompletionRate: 0, longestStreak: 0, activeBestStreak: 0, activeChallenges: 0 }, reminders: [], dailyTrend: [] });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'saving',
    frequency: 'daily',
    targetAmount: '',
    reminderTime: '09:00',
    reminderEnabled: true,
    color: '#0D6E52',
    isChallenge: false,
    challengeTargetDays: 30,
  });

  const load = useCallback(async () => {
    try {
      const res = await api('/api/habits');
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

  const toggleHabit = async (habitId, date = todayISO()) => {
    try {
      const res = await api(`/api/habits/${habitId}/toggle`, { method: 'POST', body: { date } });
      toast.success(res.completed ? 'Check-in recorded! Keep the streak alive.' : 'Check-in removed.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openAdd = (challenge = false) => {
    setEditing(null);
    setForm({
      name: challenge ? '14-Day Cook at Home Challenge' : '',
      category: challenge ? 'spending' : 'saving',
      frequency: 'daily',
      targetAmount: challenge ? '15' : '',
      reminderTime: '09:00',
      reminderEnabled: true,
      color: challenge ? '#DC2626' : '#0D6E52',
      isChallenge: challenge,
      challengeTargetDays: challenge ? 14 : 30,
    });
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setEditing(h);
    setForm({
      name: h.name,
      category: h.category,
      frequency: h.frequency,
      targetAmount: h.targetAmount ? String(h.targetAmount) : '',
      reminderTime: h.reminderTime || '09:00',
      reminderEnabled: h.reminderEnabled,
      color: h.color || '#0D6E52',
      isChallenge: h.isChallenge,
      challengeTargetDays: h.challengeTargetDays || 30,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/api/habits/${editing.id}`, {
          method: 'PUT',
          body: { ...form, targetAmount: Number(form.targetAmount) || 0 },
        });
        toast.success('Habit updated.');
      } else {
        await api('/api/habits', {
          method: 'POST',
          body: { ...form, targetAmount: Number(form.targetAmount) || 0 },
        });
        toast.success(form.isChallenge ? 'Financial challenge started!' : 'New financial habit created.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this habit and its streak history?')) return;
    try {
      await api(`/api/habits/${id}`, { method: 'DELETE' });
      toast.success('Habit deleted.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const enableBrowserReminders = async () => {
    if (!('Notification' in window)) {
      toast.info('Your browser does not support desktop notifications — use the in-app bell icon instead.');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      toast.success('Browser reminders enabled for upcoming financial habits!');
    } else {
      toast.info('Notifications blocked. You can always view due habits in the bell menu.');
    }
  };

  const regularHabits = data.habits.filter((h) => !h.isChallenge);
  const challenges = data.habits.filter((h) => h.isChallenge);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Financial Habit Tracker</h2>
          <p className="text-sm text-slate-500">Build unbreakable saving, budgeting, and investing streaks with daily check-ins.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={enableBrowserReminders} className="btn-secondary">
            <Bell className="h-4 w-4" />
            Enable Reminders
          </button>
          <button type="button" onClick={() => openAdd(true)} className="btn-secondary border-amber-200 text-amber-700 hover:bg-amber-50">
            <Trophy className="h-4 w-4" />
            Start Challenge
          </button>
          <button type="button" onClick={() => openAdd(false)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Habit
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current Best Streak" value={`${data.summary.activeBestStreak}`} icon={Flame} accent="amber" subtext={`All-time record: ${data.summary.longestStreak}`} />
        <StatCard label="Completed Today" value={`${data.summary.completedCurrent} / ${data.summary.totalHabits}`} icon={CheckCircle2} accent="brand" subtext={`${data.summary.dueCurrent} pending check-in`} />
        <StatCard label="Avg Completion Rate" value={`${data.summary.avgCompletionRate}%`} icon={CalendarDays} accent="sky" subtext="Rolling window consistency" />
        <StatCard label="Active Challenges" value={data.summary.activeChallenges} icon={Trophy} accent="rose" subtext="Sprint-based money goals" />
      </div>

      {/* 28-Day Consistency Chart */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">28-Day Consistency Rhythm</h3>
            <p className="text-xs text-slate-500">Number of financial habits completed each day</p>
          </div>
          <span className="badge bg-brand-50 text-brand-700">
            <Sparkles className="h-3 w-3" /> Last 4 weeks
          </span>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.dailyTrend}>
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} interval={3} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={28} />
              <Tooltip formatter={(val) => [`${val} habits`, 'Completed']} />
              <Bar dataKey="completed" fill="#0D6E52" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Active Challenges */}
      {challenges.length > 0 && (
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" /> Financial Challenges
          </h3>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {challenges.map((ch) => {
              const target = ch.challengeTargetDays || 30;
              const pct = Math.min(100, Math.round((ch.totalCompletions / target) * 100));
              return (
                <div key={ch.id} className="card border-amber-200/80 bg-gradient-to-br from-amber-50/50 to-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleHabit(ch.id)}
                        className="mt-0.5 transition hover:scale-105"
                        title="Check in today"
                      >
                        {ch.completedCurrent ? (
                          <CheckCircle2 className="h-7 w-7 text-brand-600" />
                        ) : (
                          <Circle className="h-7 w-7 text-amber-400" />
                        )}
                      </button>
                      <div>
                        <span className="badge bg-amber-100 text-amber-800 mb-1">Challenge · {target} Days</span>
                        <h4 className="text-base font-bold text-slate-900">{ch.name}</h4>
                        <p className="text-xs text-slate-500">
                          {ch.targetAmount > 0 ? `Est. ${formatCurrency(ch.targetAmount, currency)} saved per check-in · ` : ''}
                          Reminder {ch.reminderTime}
                        </p>
                      </div>
                    </div>
                    <button type="button" onClick={() => handleDelete(ch.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-700">{ch.totalCompletions} / {target} days completed</span>
                      <span className="font-bold text-amber-700 tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-amber-100">
                      <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Core Habits with Interactive 28-Day Heatmap */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Your Financial Habits</h3>
        {loading ? (
          <div className="card p-8 text-center text-slate-400">Loading habits...</div>
        ) : regularHabits.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-sm text-slate-500">No financial habits yet. Click “New Habit” to build your first streak.</p>
          </div>
        ) : (
          regularHabits.map((h) => (
            <div key={h.id} className="card p-5 transition hover:border-slate-300/90">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleHabit(h.id)}
                    className="mt-0.5 shrink-0 transition hover:scale-105"
                    aria-label={`Toggle ${h.name}`}
                  >
                    {h.completedCurrent ? (
                      <CheckCircle2 className="h-7 w-7" style={{ color: h.color }} />
                    ) : (
                      <Circle className="h-7 w-7 text-slate-300 hover:text-brand-500" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900">{h.name}</h4>
                      <span className="badge bg-slate-100 text-slate-600 capitalize">{h.category}</span>
                      <span className="badge bg-brand-50 text-brand-700 capitalize">{h.frequency}</span>
                      {h.reminderEnabled && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                          <Bell className="h-3 w-3" /> {h.reminderTime}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {h.targetAmount > 0 ? `Target: ${formatCurrency(h.targetAmount, currency)} · ` : ''}
                      {h.completionRate}% completion rate · Best streak: {h.bestStreak} {h.frequency === 'daily' ? 'days' : h.frequency === 'weekly' ? 'wks' : 'mos'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {/* Streak Badge */}
                  <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2">
                    <Flame className="h-4 w-4 text-amber-600" />
                    <span className="text-sm font-extrabold text-amber-800 tabular-nums">{h.currentStreak}</span>
                    <span className="text-[11px] font-semibold text-amber-700">streak</span>
                  </div>

                  {/* Mini 28-day heatmap (clickable for daily habits!) */}
                  <div className="flex items-center gap-[3px]" title="Last 28 days activity (click a day to toggle)">
                    {h.heatmap.map((cell) => (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => h.frequency === 'daily' && toggleHabit(h.id, cell.date)}
                        title={`${cell.date}: ${cell.completed ? 'Completed' : 'Missed'}`}
                        className={`h-4 w-2 sm:w-2.5 rounded-[3px] transition ${
                          h.frequency === 'daily' ? 'cursor-pointer hover:scale-125' : 'cursor-default'
                        }`}
                        style={{
                          backgroundColor: cell.completed ? h.color : '#E2E8F0',
                          opacity: cell.completed ? 1 : 0.7,
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openEdit(h)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(h.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Habit' : form.isChallenge ? 'Start Financial Challenge' : 'Create Financial Habit'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Habit / Challenge Name</label>
            <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" placeholder="e.g., Transfer $25 to savings daily" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {HABIT_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Frequency</label>
              <select value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))} className="input">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Target Amount (Optional)</label>
              <input type="number" min="0" step="0.01" value={form.targetAmount} onChange={(e) => setForm((f) => ({ ...f, targetAmount: e.target.value }))} className="input tabular-nums" placeholder="20" />
            </div>
            <div>
              <label className="label">Reminder Time</label>
              <input type="time" value={form.reminderTime} onChange={(e) => setForm((f) => ({ ...f, reminderTime: e.target.value }))} className="input" />
            </div>
          </div>
          {form.isChallenge && !editing && (
            <div>
              <label className="label">Challenge Duration (Days)</label>
              <input type="number" min="3" max="365" value={form.challengeTargetDays} onChange={(e) => setForm((f) => ({ ...f, challengeTargetDays: Number(e.target.value) }))} className="input tabular-nums" />
            </div>
          )}
          <div>
            <label className="label">Accent Color</label>
            <div className="flex gap-2">
              {HABIT_COLORS.map((c) => (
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
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.reminderEnabled} onChange={(e) => setForm((f) => ({ ...f, reminderEnabled: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            Show in reminder bell until completed
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update Habit' : 'Create Habit'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
