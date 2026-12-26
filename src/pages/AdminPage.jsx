import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Users,
  Activity,
  Flame,
  Target,
  Download,
  Search,
  MessageSquareWarning,
  ShieldCheck,
  UserX,
  UserCheck,
  Trash2,
} from 'lucide-react';
import { api, downloadTextFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatCurrency, formatMonthLabel, formatDateShort } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';

export default function AdminPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [feedback, setFeedback] = useState([]);
  const [replyItem, setReplyItem] = useState(null);
  const [replyForm, setReplyForm] = useState({ status: 'in_progress', adminResponse: '' });

  const loadAll = useCallback(async () => {
    try {
      const [ov, us, fb] = await Promise.all([
        api('/api/admin/overview'),
        api(`/api/admin/users${userSearch ? `?search=${encodeURIComponent(userSearch)}` : ''}`),
        api('/api/admin/feedback'),
      ]);
      setOverview(ov);
      setUsers(us.users || []);
      setFeedback(fb.items || []);
    } catch (err) {
      toast.error(err.message);
    }
  }, [userSearch, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleStatus = async (targetUser) => {
    const next = targetUser.status === 'active' ? 'suspended' : 'active';
    try {
      await api(`/api/admin/users/${targetUser.id}`, { method: 'PATCH', body: { status: next } });
      toast.success(`${targetUser.name} marked as ${next}.`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleRole = async (targetUser) => {
    const next = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      await api(`/api/admin/users/${targetUser.id}`, { method: 'PATCH', body: { role: next } });
      toast.success(`${targetUser.name} role updated to ${next}.`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Permanently delete user ${targetUser.name}?`)) return;
    try {
      await api(`/api/admin/users/${targetUser.id}`, { method: 'DELETE' });
      toast.success('User deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/admin/feedback/${replyItem.id}`, { method: 'PATCH', body: replyForm });
      toast.success('Ticket updated.');
      setReplyItem(null);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExportReport = async () => {
    try {
      const csv = await api('/api/admin/export/report');
      downloadTextFile(csv, 'habitwealth-admin-analytics.csv');
      toast.success('Admin analytics CSV downloaded.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="card p-10 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-rose-400" />
        <h3 className="mt-3 text-lg font-bold text-slate-900">Administrator Access Required</h3>
        <p className="mt-1 text-sm text-slate-500">Sign in with an administrator account to access platform management tools.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Admin Management Panel</h2>
          <p className="text-sm text-slate-500">Platform KPIs, user governance, usage analytics, and feedback triage.</p>
        </div>
        <button type="button" onClick={handleExportReport} className="btn-primary">
          <Download className="h-4 w-4" />
          Export Analytics CSV
        </button>
      </div>

      {/* KPIs */}
      {overview && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Active Users" value={`${overview.kpis.activeUsers} / ${overview.kpis.totalUsers}`} icon={Users} accent="brand" subtext={`${overview.kpis.engagementRate}% weekly engaged`} />
          <StatCard label="Habit Completion KPI" value={`${overview.kpis.avgHabitCompletionRate}%`} icon={Flame} accent="amber" subtext={`${overview.kpis.totalHabits} active habits`} />
          <StatCard label="Avg Goal Completion" value={`${overview.kpis.avgGoalCompletionRate}%`} icon={Target} accent="sky" subtext={`${overview.kpis.totalGoals} tracked goals`} />
          <StatCard label="Monthly Activity" value={overview.kpis.monthlyTransactions} icon={Activity} accent="indigo" subtext={`${overview.kpis.openFeedbackCount} open tickets`} />
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { key: 'overview', label: 'Usage Analytics', icon: Activity },
          { key: 'users', label: `Users (${users.length})`, icon: Users },
          { key: 'feedback', label: `Feedback & Issues (${overview?.kpis?.openFeedbackCount || 0} open)`, icon: MessageSquareWarning },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && overview && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900">Monthly Platform Engagement</h3>
            <p className="text-xs text-slate-500 mb-4">Transactions logged vs habit check-ins completed</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overview.monthlyActivity.map((m) => ({ ...m, label: formatMonthLabel(m.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="habitCheckIns" name="Habit Check-Ins" stroke="#0D6E52" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="transactions" name="Transactions" stroke="#0E7490" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900">Habit Completion by Category</h3>
            <p className="text-xs text-slate-500 mb-4">Platform-wide consistency score (%)</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.habitByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => [`${val}%`, 'Avg Completion']} />
                  <Bar dataKey="avgRate" fill="#D97706" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="input pl-9"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-3">User</th>
                  <th className="py-3 pr-3">Role</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 pr-3">Activity</th>
                  <th className="py-3 pr-3 text-right">Net Worth</th>
                  <th className="py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`badge capitalize ${u.role === 'admin' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`badge capitalize ${u.status === 'active' ? 'bg-brand-50 text-brand-700' : 'bg-rose-50 text-rose-700'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600">
                      {u.stats.transactions} tx · {u.stats.habits} habits · {u.stats.goals} goals
                    </td>
                    <td className="py-3 pr-3 text-right font-bold tabular-nums text-slate-900">
                      {formatCurrency(u.stats.netWorth, u.currency)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {u.id !== user.id && (
                        <>
                          <button type="button" onClick={() => handleToggleRole(u)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100" title="Toggle Role">
                            {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                          </button>
                          <button type="button" onClick={() => handleToggleStatus(u)} className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700" title={u.status === 'active' ? 'Suspend' : 'Reactivate'}>
                            {u.status === 'active' ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                          </button>
                          <button type="button" onClick={() => handleDeleteUser(u)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="space-y-3">
          {feedback.length === 0 ? (
            <div className="card p-10 text-center text-sm text-slate-400">No feedback tickets yet.</div>
          ) : (
            feedback.map((item) => (
              <div key={item.id} className="card p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`badge capitalize ${
                          item.status === 'resolved'
                            ? 'bg-brand-50 text-brand-700'
                            : item.status === 'in_progress'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                      <span className="badge bg-slate-100 text-slate-600 capitalize">{item.category}</span>
                      <span className="text-xs text-slate-400">{formatDateShort(item.created_at)}</span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{item.subject}</h4>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      From: <strong className="text-slate-600">{item.user_name}</strong> ({item.user_email})
                    </p>
                    {item.admin_response && (
                      <div className="mt-2.5 rounded-xl bg-brand-50 p-3 text-xs text-brand-900">
                        <strong>Response:</strong> {item.admin_response}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyItem(item);
                      setReplyForm({ status: item.status, adminResponse: item.admin_response || '' });
                    }}
                    className="btn-secondary shrink-0"
                  >
                    Respond / Update
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        open={Boolean(replyItem)}
        onClose={() => setReplyItem(null)}
        title={`Respond to: ${replyItem?.subject || ''}`}
        subtitle={`Submitted by ${replyItem?.user_name || ''}`}
      >
        <form onSubmit={handleReplySubmit} className="space-y-4">
          <div>
            <label className="label">Ticket Status</label>
            <select value={replyForm.status} onChange={(e) => setReplyForm((f) => ({ ...f, status: e.target.value }))} className="input">
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <div>
            <label className="label">Admin Response</label>
            <textarea rows={3} value={replyForm.adminResponse} onChange={(e) => setReplyForm((f) => ({ ...f, adminResponse: e.target.value }))} className="input" placeholder="Write a clear response for the user..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReplyItem(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Response</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
