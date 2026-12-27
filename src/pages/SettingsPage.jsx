import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Target,
  Palette,
  AlarmClock,
  Users,
  Sun,
  Moon,
  Monitor,
  Volume2,
  Bell,
  Star,
  Archive,
  RotateCcw,
  Check,
  LogOut,
  Trash2,
  Plus,
  Play,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, getInitials, detectCurrencyFromLocale, getDetectedRegionName, SUPPORTED_CURRENCIES } from '../lib/format';
import { playAlarmTone, getRecentAccounts, removeRecentAccount } from '../lib/alarm';

const ACCENTS = [
  { key: 'emerald', label: 'Emerald', hex: '#0D6E52' },
  { key: 'ocean', label: 'Ocean Blue', hex: '#0E7490' },
  { key: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { key: 'amber', label: 'Amber Gold', hex: '#B45309' },
];

const TONES = [
  { key: 'chime', label: 'Gentle Chime', desc: 'Soft ascending triad' },
  { key: 'bell', label: 'Classic Bell', desc: 'Clear double chime' },
  { key: 'pulse', label: 'Digital Pulse', desc: 'Crisp alert beeps' },
];

export default function SettingsPage() {
  const { user, updateUser, login, logout } = useAuth();
  const { theme, accentColor, density, setAppearance } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const currency = user?.currency || 'USD';

  const [tab, setTab] = useState('goals');

  // --- Goals Focus state ---
  const [goals, setGoals] = useState([]);
  const [selectedActiveIds, setSelectedActiveIds] = useState(new Set());
  const [selectedFocusIds, setSelectedFocusIds] = useState(new Set());
  const [savingGoals, setSavingGoals] = useState(false);

  // --- Alarms state ---
  const [alarmForm, setAlarmForm] = useState({
    remindersEnabled: user?.remindersEnabled ?? true,
    alarmEnabled: user?.alarmEnabled ?? true,
    alarmSound: user?.alarmSound ?? true,
    alarmTone: user?.alarmTone || 'chime',
    alarmVolume: user?.alarmVolume ?? 70,
    alarmSnoozeMin: user?.alarmSnoozeMin ?? 10,
  });
  const [habits, setHabits] = useState([]);
  const [notifPermission, setNotifPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [savingAlarms, setSavingAlarms] = useState(false);

  // --- Switch Account state ---
  const [recentAccounts, setRecentAccounts] = useState(() => getRecentAccounts());
  const [switchEmail, setSwitchEmail] = useState('');
  const [switchPassword, setSwitchPassword] = useState('');
  const [switching, setSwitching] = useState(false);

  const loadGoalsAndHabits = useCallback(async () => {
    try {
      const [gRes, hRes] = await Promise.all([
        api('/api/goals?includeArchived=true'),
        api('/api/habits'),
      ]);
      const allGoals = gRes.goals || [];
      setGoals(allGoals);
      setSelectedActiveIds(new Set(allGoals.filter((g) => g.isActive).map((g) => g.id)));
      setSelectedFocusIds(new Set(allGoals.filter((g) => g.isFocused && g.isActive).map((g) => g.id)));
      setHabits(hRes.habits || []);
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    loadGoalsAndHabits();
  }, [loadGoalsAndHabits]);

  useEffect(() => {
    if (user) {
      setAlarmForm({
        remindersEnabled: user.remindersEnabled ?? true,
        alarmEnabled: user.alarmEnabled ?? true,
        alarmSound: user.alarmSound ?? true,
        alarmTone: user.alarmTone || 'chime',
        alarmVolume: user.alarmVolume ?? 70,
        alarmSnoozeMin: user.alarmSnoozeMin ?? 10,
      });
    }
  }, [user]);

  const toggleActiveGoal = (id) => {
    setSelectedActiveIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setSelectedFocusIds((fp) => {
          const nf = new Set(fp);
          nf.delete(id);
          return nf;
        });
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleFocusGoal = (id) => {
    if (!selectedActiveIds.has(id)) {
      setSelectedActiveIds((prev) => new Set([...prev, id]));
    }
    setSelectedFocusIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveGoalSelection = async () => {
    setSavingGoals(true);
    try {
      const res = await api('/api/goals/preferences', {
        method: 'PUT',
        body: {
          activeGoalIds: [...selectedActiveIds],
          focusedGoalIds: [...selectedFocusIds],
        },
      });
      setGoals(res.goals || []);
      toast.success('Goal preferences saved! Dashboard & Goals now show only your selected goals.');
      window.dispatchEvent(new CustomEvent('hw:data-updated'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingGoals(false);
    }
  };

  const saveAppearance = async (patch) => {
    setAppearance(patch);
    try {
      const res = await api('/api/auth/preferences', { method: 'PUT', body: patch });
      updateUser(res.user);
      toast.success('Appearance updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const saveAlarmSettings = async (patch = alarmForm) => {
    setSavingAlarms(true);
    try {
      const res = await api('/api/auth/preferences', { method: 'PUT', body: patch });
      updateUser(res.user);
      toast.success('Alarm & notification settings saved.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingAlarms(false);
    }
  };

  const updateHabitReminder = async (habit, patch) => {
    try {
      const res = await api(`/api/habits/${habit.id}`, {
        method: 'PUT',
        body: {
          name: habit.name,
          category: habit.category,
          frequency: habit.frequency,
          targetAmount: habit.targetAmount,
          color: habit.color,
          reminderTime: patch.reminderTime ?? habit.reminderTime,
          reminderEnabled: patch.reminderEnabled ?? habit.reminderEnabled,
        },
      });
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? res.habit : h)));
      toast.success(`Updated alarm for "${habit.name}".`);
      window.dispatchEvent(new CustomEvent('hw:data-updated'));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const requestDesktopNotifications = async () => {
    if (!('Notification' in window)) {
      toast.info('Desktop notifications are not supported by this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      toast.success('Desktop notifications enabled!');
    } else {
      toast.info('Notifications blocked in browser settings — in-app alarms will still work.');
    }
  };

  const handleSwitchAccount = async (e) => {
    e.preventDefault();
    setSwitching(true);
    try {
      const nextUser = await login(switchEmail.trim(), switchPassword);
      setSwitchPassword('');
      setRecentAccounts(getRecentAccounts());
      toast.success(`Switched to ${nextUser.name}!`);
      navigate(nextUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSwitching(false);
    }
  };

  const handleSignOutToLogin = async () => {
    await logout();
    navigate('/login');
  };

  const handleRemoveRecent = (email) => {
    setRecentAccounts(removeRecentAccount(email));
  };

  const tabs = [
    { key: 'goals', label: 'Goals Focus', icon: Target },
    { key: 'appearance', label: 'Appearance', icon: Palette },
    { key: 'alarms', label: 'Alarms & Alerts', icon: AlarmClock },
    { key: 'account', label: 'Switch Account', icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">
          Choose which goals to focus on, customize appearance, configure habit alarms, and switch accounts.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: GOALS FOCUS */}
      {tab === 'goals' && (
        <div className="card p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Keep Only Your Specific Active Goals</h3>
              <p className="text-xs text-slate-500">
                Uncheck goals to archive/hide them from your Dashboard and Savings Goals page (no data is deleted — restore anytime). Star goals to pin them first.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/goals')}
                className="btn-secondary !py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Edit / Create Goals
              </button>
              <button
                type="button"
                onClick={saveGoalSelection}
                disabled={savingGoals}
                className="btn-primary !py-2 text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {savingGoals ? 'Saving…' : 'Save Selected Goals'}
              </button>
            </div>
          </div>

          {goals.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No savings goals created yet. Head to Savings Goals to add your first goal.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
              {goals.map((g) => {
                const isActive = selectedActiveIds.has(g.id);
                const isFocused = selectedFocusIds.has(g.id);
                return (
                  <div
                    key={g.id}
                    className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between transition ${
                      isActive ? 'bg-white' : 'bg-slate-50 opacity-75'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={() => toggleActiveGoal(g.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{g.name}</span>
                          <span className="badge bg-slate-100 text-slate-600">{g.category}</span>
                          {!isActive && (
                            <span className="badge bg-amber-50 text-amber-700">
                              <Archive className="h-3 w-3" aria-hidden="true" /> Hidden / Archived
                            </span>
                          )}
                          {isActive && isFocused && (
                            <span className="badge bg-brand-50 text-brand-700">
                              <Star className="h-3 w-3 fill-current" aria-hidden="true" /> Focused
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {formatCurrency(g.currentAmount, currency)} of {formatCurrency(g.targetAmount, currency)} ({g.progress}%)
                        </p>
                      </div>
                    </label>

                    <div className="flex items-center gap-2 pl-7 sm:pl-0">
                      <button
                        type="button"
                        onClick={() => toggleFocusGoal(g.id)}
                        aria-label={isFocused ? `Unstar ${g.name}` : `Focus on ${g.name}`}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          isFocused
                            ? 'border-brand-300 bg-brand-50 text-brand-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${isFocused ? 'fill-current' : ''}`} aria-hidden="true" />
                        {isFocused ? 'Focused' : 'Pin'}
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => toggleActiveGoal(g.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Showing <strong>{selectedActiveIds.size}</strong> active goal{selectedActiveIds.size === 1 ? '' : 's'} ({selectedFocusIds.size} focused). Remember to click <strong>Save Selected Goals</strong> to apply.
          </p>
        </div>
      )}

      {/* TAB 2: APPEARANCE */}
      {tab === 'appearance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Color Theme</h3>
            <p className="text-xs text-slate-500">Switch instantly between light, dark, or your system preference.</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'light', label: 'Light', icon: Sun },
                { key: 'dark', label: 'Dark', icon: Moon },
                { key: 'system', label: 'System', icon: Monitor },
              ].map((m) => {
                const Icon = m.icon;
                const active = theme === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => saveAppearance({ theme: m.key })}
                    className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      active
                        ? 'border-brand-600 bg-brand-50 text-brand-700'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Accent Color</h3>
            <p className="text-xs text-slate-500">Personalize buttons, active highlights, and progress bars.</p>
            <div className="grid grid-cols-2 gap-3">
              {ACCENTS.map((a) => {
                const active = accentColor === a.key;
                return (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => saveAppearance({ accentColor: a.key })}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      active
                        ? 'border-brand-600 bg-brand-50 text-slate-900'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: a.hex }}
                    >
                      {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Layout Density</h3>
            <p className="text-xs text-slate-500">Choose generous breathing room or a tighter information-dense view.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: 'comfortable', label: 'Comfortable', desc: 'Balanced padding & spacious cards' },
                { key: 'compact', label: 'Compact', desc: 'Fits more metrics on one screen' },
              ].map((d) => {
                const active = density === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => saveAppearance({ density: d.key })}
                    className={`rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      active
                        ? 'border-brand-600 bg-brand-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-900">{d.label}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{d.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Region &amp; Currency</h3>
                <p className="text-xs text-slate-500">
                  Detected region: <strong>{getDetectedRegionName()}</strong> ({detectCurrencyFromLocale()})
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const detected = detectCurrencyFromLocale();
                  try {
                    const res = await api('/api/auth/profile', {
                      method: 'PUT',
                      body: { name: user.name, currency: detected },
                    });
                    updateUser(res.user);
                    toast.success(`Currency switched to ${detected} based on your region!`);
                  } catch (err) {
                    toast.error(err.message);
                  }
                }}
                className="btn-secondary !py-1.5 !px-3 text-xs shrink-0"
              >
                Use Regional ({detectCurrencyFromLocale()})
              </button>
            </div>
            <div>
              <label htmlFor="settings-currency" className="label">Display Currency</label>
              <select
                id="settings-currency"
                value={currency}
                onChange={async (e) => {
                  const next = e.target.value;
                  try {
                    const res = await api('/api/auth/profile', {
                      method: 'PUT',
                      body: { name: user.name, currency: next },
                    });
                    updateUser(res.user);
                    toast.success(`Currency updated to ${next}.`);
                  } catch (err) {
                    toast.error(err.message);
                  }
                }}
                className="input"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALARMS & NOTIFICATIONS */}
      {tab === 'alarms' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Notification &amp; Alarm Engine</h3>
                <p className="text-xs text-slate-500">
                  Play an alarm chime and show a snoozable alert popup when a habit reminder hits its scheduled time.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('hw:alarm-preview'))
                }
                className="btn-secondary !py-1.5 !px-3 text-xs shrink-0"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Preview Alarm
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900">In-App Reminders</p>
                  <p className="text-xs text-slate-500">Show due habits in the top reminder bell</p>
                </div>
                <input
                  type="checkbox"
                  checked={alarmForm.remindersEnabled}
                  onChange={(e) => setAlarmForm((f) => ({ ...f, remindersEnabled: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Scheduled Alarm Popups</p>
                  <p className="text-xs text-slate-500">Trigger an alert dialog at each habit’s scheduled time</p>
                </div>
                <input
                  type="checkbox"
                  checked={alarmForm.alarmEnabled}
                  onChange={(e) => setAlarmForm((f) => ({ ...f, alarmEnabled: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Alarm Sound</p>
                  <p className="text-xs text-slate-500">Synthesized offline audio tone when alarm rings</p>
                </div>
                <input
                  type="checkbox"
                  checked={alarmForm.alarmSound}
                  onChange={(e) => setAlarmForm((f) => ({ ...f, alarmSound: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>
            </div>

            <div>
              <p className="label">Alarm Tone</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {TONES.map((t) => {
                  const active = alarmForm.alarmTone === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setAlarmForm((f) => ({ ...f, alarmTone: t.key }));
                        playAlarmTone(t.key, alarmForm.alarmVolume);
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        active ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">{t.label}</p>
                      <p className="text-[11px] text-slate-500">{t.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <label htmlFor="alarm-volume" className="text-slate-600 uppercase tracking-wide">Volume</label>
                  <span className="text-brand-700 tabular-nums">{alarmForm.alarmVolume}%</span>
                </div>
                <input
                  id="alarm-volume"
                  type="range"
                  min="0"
                  max="100"
                  value={alarmForm.alarmVolume}
                  onChange={(e) => setAlarmForm((f) => ({ ...f, alarmVolume: Number(e.target.value) }))}
                  className="w-full accent-brand-600"
                />
              </div>

              <div>
                <label htmlFor="alarm-snooze" className="label">Snooze Duration</label>
                <select
                  id="alarm-snooze"
                  value={alarmForm.alarmSnoozeMin}
                  onChange={(e) => setAlarmForm((f) => ({ ...f, alarmSnoozeMin: Number(e.target.value) }))}
                  className="input"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3.5">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <Bell className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <span>
                  Browser Notifications:{' '}
                  <strong className="capitalize">{notifPermission}</strong>
                </span>
              </div>
              <button type="button" onClick={requestDesktopNotifications} className="btn-secondary !py-1.5 !px-3 text-xs">
                {notifPermission === 'granted' ? 'Enabled' : 'Enable Desktop Alerts'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => playAlarmTone(alarmForm.alarmTone, alarmForm.alarmVolume)}
                className="btn-secondary"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Test Sound
              </button>
              <button
                type="button"
                disabled={savingAlarms}
                onClick={() => saveAlarmSettings()}
                className="btn-primary"
              >
                {savingAlarms ? 'Saving…' : 'Save Alarm Settings'}
              </button>
            </div>
          </div>

          {/* Per-Habit Alarm Schedule */}
          <div className="card p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Habit Alarm Schedule</h3>
              <p className="text-xs text-slate-500">Adjust the exact daily alarm time for each financial habit.</p>
            </div>
            {habits.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">No active habits scheduled yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {habits.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{h.name}</p>
                      <p className="text-xs text-slate-500 capitalize">{h.frequency} · {h.currentStreak} streak</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        aria-label={`Alarm time for ${h.name}`}
                        defaultValue={h.reminderTime || '09:00'}
                        onBlur={(e) => {
                          if (e.target.value && e.target.value !== h.reminderTime) {
                            updateHabitReminder(h, { reminderTime: e.target.value });
                          }
                        }}
                        className="input !w-auto !py-1.5 !px-2.5 text-xs tabular-nums"
                      />
                      <input
                        type="checkbox"
                        aria-label={`Enable alarm for ${h.name}`}
                        checked={h.reminderEnabled}
                        onChange={(e) => updateHabitReminder(h, { reminderEnabled: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SWITCH ACCOUNT */}
      {tab === 'account' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Currently Signed In</h3>
              <p className="text-xs text-slate-500">Your active session and saved quick-switch accounts on this device.</p>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-brand-200 bg-brand-50 p-4">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: user?.avatarColor || '#0D6E52' }}
              >
                {getInitials(user?.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-600">{user?.email}</p>
              </div>
              <span className="badge bg-white text-brand-700 capitalize">{user?.role}</span>
            </div>

            {recentAccounts.filter((a) => a.email !== user?.email).length > 0 && (
              <div>
                <p className="label">Saved Accounts on This Device</p>
                <div className="space-y-2">
                  {recentAccounts
                    .filter((a) => a.email !== user?.email)
                    .map((acc) => (
                      <div key={acc.email} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                        <button
                          type="button"
                          onClick={() => setSwitchEmail(acc.email)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-80"
                        >
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: acc.avatarColor || '#0E7490' }}
                          >
                            {getInitials(acc.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">{acc.name}</p>
                            <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecent(acc.email)}
                          aria-label={`Remove ${acc.email} from saved list`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOutToLogin}
              className="btn-secondary w-full text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out &amp; Go to Login Screen
            </button>
          </div>

          <form onSubmit={handleSwitchAccount} className="card p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Switch to Another Account</h3>
              <p className="text-xs text-slate-500">
                Sign directly into a different account without leaving the workspace. Passwords are never saved locally.
              </p>
            </div>
            <div>
              <label htmlFor="switch-email" className="label">Account Email</label>
              <input
                id="switch-email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={switchEmail}
                onChange={(e) => setSwitchEmail(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="switch-password" className="label">Password</label>
              <input
                id="switch-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter password"
                value={switchPassword}
                onChange={(e) => setSwitchPassword(e.target.value)}
                className="input"
              />
            </div>
            <button type="submit" disabled={switching} className="btn-primary w-full">
              <Users className="h-4 w-4" aria-hidden="true" />
              {switching ? 'Switching account…' : 'Switch Account'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
