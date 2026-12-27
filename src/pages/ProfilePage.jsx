import React, { useEffect, useState } from 'react';
import {
  UserCircle,
  Lock,
  MessageSquare,
  Download,
  Send,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { api, downloadTextFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { formatDateShort, detectCurrencyFromLocale, getDetectedRegionName, SUPPORTED_CURRENCIES } from '../lib/format';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    occupation: user?.occupation || '',
    currency: user?.currency || 'USD',
    monthlyIncomeTarget: user?.monthlyIncomeTarget || 0,
    monthlySavingsTarget: user?.monthlySavingsTarget || 0,
    riskProfile: user?.riskProfile || 'moderate',
    primaryGoal: user?.primaryGoal || '',
    remindersEnabled: user?.remindersEnabled ?? true,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPass, setSavingPass] = useState(false);

  const [feedbackList, setFeedbackList] = useState([]);
  const [fbForm, setFbForm] = useState({ subject: '', category: 'feedback', message: '' });
  const [sendingFb, setSendingFb] = useState(false);

  useEffect(() => {
    api('/api/feedback').then((res) => setFeedbackList(res.items || [])).catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api('/api/auth/profile', { method: 'PUT', body: profile });
      updateUser(res.user);
      toast.success('Financial profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      await api('/api/auth/password', {
        method: 'PUT',
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      toast.success('Password updated successfully.');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPass(false);
    }
  };

  const handleExportAll = async () => {
    try {
      const data = await api('/api/auth/export');
      downloadTextFile(JSON.stringify(data, null, 2), 'habitwealth-my-data.json', 'application/json');
      toast.success('Full data backup exported.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    setSendingFb(true);
    try {
      const res = await api('/api/feedback', { method: 'POST', body: fbForm });
      setFeedbackList((prev) => [res.item, ...prev]);
      setFbForm({ subject: '', category: 'feedback', message: '' });
      toast.success('Feedback submitted to the admin team.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingFb(false);
    }
  };

  const statusTone = (st) => {
    if (st === 'resolved') return 'bg-brand-50 text-brand-700';
    if (st === 'in_progress') return 'bg-sky-50 text-sky-700';
    return 'bg-amber-50 text-amber-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Profile, Settings &amp; Feedback</h2>
          <p className="text-sm text-slate-500">Manage your personal financial profile, security, data export, and support tickets.</p>
        </div>
        <button type="button" onClick={handleExportAll} className="btn-secondary">
          <Download className="h-4 w-4" />
          Export My Data (JSON)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Financial Profile Form */}
        <form onSubmit={handleSaveProfile} className="card p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserCircle className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-bold text-slate-900">Personal Financial Profile</h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Full Name</label>
              <input type="text" required value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Email (Account ID)</label>
              <input type="email" value={user?.email || ''} disabled className="input bg-slate-50 text-slate-500" />
            </div>
            <div>
              <label className="label">Phone</label>
              <input type="text" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} className="input" placeholder="+1 (555) 000-0000" />
            </div>
            <div>
              <label className="label">Occupation</label>
              <input type="text" value={profile.occupation} onChange={(e) => setProfile((p) => ({ ...p, occupation: e.target.value }))} className="input" placeholder="Student, Analyst, Engineer..." />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="profile-currency" className="label !mb-0">Preferred Currency</label>
                <button
                  type="button"
                  onClick={() => {
                    const detected = detectCurrencyFromLocale();
                    setProfile((p) => ({ ...p, currency: detected }));
                    toast.info(`Set to ${detected} based on ${getDetectedRegionName()}. Click Save to apply.`);
                  }}
                  className="text-[11px] font-semibold text-brand-700 hover:underline"
                >
                  Auto-detect ({detectCurrencyFromLocale()})
                </button>
              </div>
              <select
                id="profile-currency"
                value={profile.currency}
                onChange={(e) => setProfile((p) => ({ ...p, currency: e.target.value }))}
                className="input"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Risk Profile</label>
              <select value={profile.riskProfile} onChange={(e) => setProfile((p) => ({ ...p, riskProfile: e.target.value }))} className="input">
                <option value="conservative">Conservative (Capital Safety)</option>
                <option value="moderate">Moderate (Balanced Growth)</option>
                <option value="growth">Growth (Long-Term Investing)</option>
              </select>
            </div>
            <div>
              <label className="label">Monthly Income Target</label>
              <input type="number" min="0" value={profile.monthlyIncomeTarget} onChange={(e) => setProfile((p) => ({ ...p, monthlyIncomeTarget: e.target.value }))} className="input tabular-nums" />
            </div>
            <div>
              <label className="label">Monthly Savings Target</label>
              <input type="number" min="0" value={profile.monthlySavingsTarget} onChange={(e) => setProfile((p) => ({ ...p, monthlySavingsTarget: e.target.value }))} className="input tabular-nums" />
            </div>
          </div>

          <div>
            <label className="label">Primary Financial Objective</label>
            <input type="text" value={profile.primaryGoal} onChange={(e) => setProfile((p) => ({ ...p, primaryGoal: e.target.value }))} className="input" placeholder="e.g., Build a 6-month emergency fund" />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input type="checkbox" checked={profile.remindersEnabled} onChange={(e) => setProfile((p) => ({ ...p, remindersEnabled: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Enable in-app financial habit reminders
          </label>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>

        {/* Security / Change Password */}
        <form onSubmit={handlePasswordChange} className="card p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="h-5 w-5 text-slate-700" />
            <h3 className="text-base font-bold text-slate-900">Security &amp; Password</h3>
          </div>
          <div>
            <label className="label">Current Password</label>
            <input type="password" required value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} className="input" />
          </div>
          <div>
            <label className="label">New Password</label>
            <input type="password" required minLength={8} value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} className="input" placeholder="At least 8 characters" />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input type="password" required minLength={8} value={passwords.confirmPassword} onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))} className="input" />
          </div>
          <button type="submit" disabled={savingPass} className="btn-secondary w-full">
            {savingPass ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Feedback & Complaints Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={handleFeedback} className="card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MessageSquare className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-bold text-slate-900">Send Feedback or Report an Issue</h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Subject</label>
              <input type="text" required value={fbForm.subject} onChange={(e) => setFbForm((f) => ({ ...f, subject: e.target.value }))} className="input" placeholder="Brief summary..." />
            </div>
            <div>
              <label className="label">Category</label>
              <select value={fbForm.category} onChange={(e) => setFbForm((f) => ({ ...f, category: e.target.value }))} className="input">
                <option value="feedback">General Feedback</option>
                <option value="feature">Feature Request</option>
                <option value="bug">Bug Report</option>
                <option value="complaint">Complaint</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Message</label>
            <textarea rows={3} required minLength={10} value={fbForm.message} onChange={(e) => setFbForm((f) => ({ ...f, message: e.target.value }))} className="input" placeholder="Tell us how we can improve HabitWealth..." />
          </div>
          <button type="submit" disabled={sendingFb} className="btn-primary">
            <Send className="h-4 w-4" />
            {sendingFb ? 'Sending...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">Your Submitted Tickets</h3>
          {feedbackList.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">You haven’t submitted any feedback yet.</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {feedbackList.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200/80 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{item.subject}</p>
                    <span className={`badge capitalize shrink-0 ${statusTone(item.status)}`}>
                      {item.status === 'resolved' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{item.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400 capitalize">
                    {item.category} · {formatDateShort(item.created_at)}
                  </p>
                  {item.admin_response && (
                    <div className="mt-2 rounded-lg bg-brand-50 p-2.5 text-xs text-brand-900">
                      <strong>Admin reply:</strong> {item.admin_response}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
