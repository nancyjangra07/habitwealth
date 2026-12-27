import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  Flame,
  Target,
  TrendingUp,
  UserCircle,
  Settings,
  ShieldCheck,
  Bell,
  Plus,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  Sprout,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from './ui/Toast';
import { api } from '../lib/api';
import { getInitials, todayISO } from '../lib/format';
import Modal from './ui/Modal';
import AlarmWatcher from './AlarmWatcher';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/expenses', label: 'Income & Expenses', icon: Wallet },
  { to: '/habits', label: 'Habit Tracker', icon: Flame },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/analytics', label: 'Wealth Analytics', icon: TrendingUp },
  { to: '/profile', label: 'Profile & Feedback', icon: UserCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const QUICK_CATEGORIES = {
  expense: ['Food & Dining', 'Rent & Housing', 'Transport', 'Utilities', 'Shopping', 'Entertainment', 'Subscriptions', 'Healthcare', 'Education', 'Other'],
  income: ['Salary', 'Freelance', 'Investments', 'Dividends', 'Bonus', 'Gift', 'Scholarship', 'Other'],
};

export default function Layout({ children }) {
  const { user, logout, updateUser } = useAuth();
  const { theme, setAppearance } = useTheme();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const toggleQuickTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setAppearance({ theme: next });
    try {
      const res = await api('/api/auth/preferences', { method: 'PUT', body: { theme: next } });
      updateUser(res.user);
    } catch {
      // keep local toggle responsive even offline
    }
  };

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickForm, setQuickForm] = useState({
    type: 'expense',
    title: '',
    category: 'Food & Dining',
    amount: '',
    date: todayISO(),
  });
  const [savingQuick, setSavingQuick] = useState(false);
  const bellRef = useRef(null);

  const loadReminders = async () => {
    try {
      const data = await api('/api/habits');
      setReminders(data.reminders || []);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    if (user) loadReminders();
  }, [user, location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentNav =
    [...NAV_ITEMS, { to: '/admin', label: 'Admin Panel' }].find((i) =>
      location.pathname.startsWith(i.to)
    ) || { label: 'HabitWealth' };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleQuickComplete = async (habitId) => {
    try {
      await api(`/api/habits/${habitId}/toggle`, { method: 'POST', body: { date: todayISO() } });
      toast.success('Habit checked off! Streak updated.');
      loadReminders();
      window.dispatchEvent(new CustomEvent('hw:data-updated'));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleQuickAddSubmit = async (e) => {
    e.preventDefault();
    setSavingQuick(true);
    try {
      await api('/api/transactions', {
        method: 'POST',
        body: {
          ...quickForm,
          amount: Number(quickForm.amount),
        },
      });
      toast.success(`Logged ${quickForm.type}: ${quickForm.title}`);
      setQuickAddOpen(false);
      setQuickForm({
        type: 'expense',
        title: '',
        category: 'Food & Dining',
        amount: '',
        date: todayISO(),
      });
      window.dispatchEvent(new CustomEvent('hw:data-updated'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingQuick(false);
    }
  };

  const navItems = user?.role === 'admin'
    ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Panel', icon: ShieldCheck }]
    : NAV_ITEMS;

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-slate-200/80 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold leading-tight tracking-tight text-slate-900">
                Habit<span className="text-brand-600">Wealth</span>
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Habits &amp; Wealth
              </p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom user card */}
        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: user?.avatarColor || '#0D6E52' }}
            >
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-500 capitalize">
                {user?.role === 'admin' ? 'Administrator' : user?.occupation || 'Member'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleQuickTheme}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="btn-primary !py-2 !px-3.5 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Quick Log</span>
            </button>

            {/* Reminders Bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                aria-label="Habit reminders"
              >
                <Bell className="h-[18px] w-[18px]" />
                {reminders.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                    {reminders.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-bold text-slate-900">Habit Reminders</p>
                    <span className="badge bg-amber-50 text-amber-700">{reminders.length} due</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {reminders.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <CheckCircle2 className="mx-auto h-8 w-8 text-brand-500" />
                        <p className="mt-2 text-sm font-semibold text-slate-900">All caught up!</p>
                        <p className="text-xs text-slate-500">Every reminder is completed for today.</p>
                      </div>
                    ) : (
                      reminders.map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{r.name}</p>
                            <p className="text-xs text-slate-500 capitalize">
                              {r.frequency} · {r.reminderTime} · {r.currentStreak} streak
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(r.id)}
                            className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                          >
                            Done
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-100 px-4 py-2.5 bg-slate-50 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        navigate('/habits');
                      }}
                      className="text-xs font-semibold text-brand-700 hover:underline"
                    >
                      Open Habit Tracker
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Quick Log Modal */}
      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Log Transaction"
        subtitle="Record an income source or daily expense in seconds."
      >
        <form onSubmit={handleQuickAddSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['expense', 'income'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setQuickForm((f) => ({
                    ...f,
                    type: t,
                    category: QUICK_CATEGORIES[t][0],
                  }))
                }
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  quickForm.type === t
                    ? t === 'income'
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'bg-white text-rose-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="label">Description</label>
            <input
              type="text"
              required
              placeholder={quickForm.type === 'income' ? 'e.g., Freelance milestone' : 'e.g., Grocery run'}
              value={quickForm.title}
              onChange={(e) => setQuickForm((f) => ({ ...f, title: e.target.value }))}
              className="input"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Amount</label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={quickForm.amount}
                onChange={(e) => setQuickForm((f) => ({ ...f, amount: e.target.value }))}
                className="input tabular-nums"
              />
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                required
                value={quickForm.date}
                onChange={(e) => setQuickForm((f) => ({ ...f, date: e.target.value }))}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label">Category</label>
            <select
              value={quickForm.category}
              onChange={(e) => setQuickForm((f) => ({ ...f, category: e.target.value }))}
              className="input"
            >
              {QUICK_CATEGORIES[quickForm.type].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQuickAddOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingQuick} className="btn-primary">
              {savingQuick ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Global Habit Alarm Watcher */}
      <AlarmWatcher />
    </div>
  );
}
