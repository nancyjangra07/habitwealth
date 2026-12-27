import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sprout, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { detectCurrencyFromLocale, getDetectedRegionName, SUPPORTED_CURRENCIES } from '../lib/format';
import PublicFooter from '../components/PublicFooter';

export default function OnboardingPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const detectedCurrency = detectCurrencyFromLocale();
  const detectedRegion = getDetectedRegionName();

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    occupation: user?.occupation || '',
    currency: user?.currency || detectedCurrency,
    monthlyIncomeTarget: user?.monthlyIncomeTarget || '',
    monthlySavingsTarget: user?.monthlySavingsTarget || '',
    primaryGoal: user?.primaryGoal || '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api('/api/auth/profile', {
        method: 'PUT',
        body: {
          name: user.name,
          ...form,
          monthlyIncomeTarget: Number(form.monthlyIncomeTarget) || 0,
          monthlySavingsTarget: Number(form.monthlySavingsTarget) || 0,
        },
      });
      updateUser(res.user);
      toast.success('Financial profile saved! Let’s build your first streak.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-slate-200/80 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Habit<span className="text-brand-600">Wealth</span>
            </span>
          </div>
          <span className="badge bg-brand-50 text-brand-700">Step 1 of 1</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="card w-full max-w-xl p-7 sm:p-9 shadow-soft">
          <div className="mb-6">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Account created
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
              Personalize your financial profile
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Hi {user?.name?.split(' ')[0] || 'there'}! Optional targets help personalize your dashboard insights. You can update these anytime in Profile &amp; Feedback.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onboard-occupation" className="label">Occupation</label>
                <input
                  id="onboard-occupation"
                  type="text"
                  placeholder="Student, Engineer, Designer..."
                  value={form.occupation}
                  onChange={(e) => setForm((f) => ({ ...f, occupation: e.target.value }))}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="onboard-currency" className="label">Preferred Currency</label>
                <select
                  id="onboard-currency"
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                  className="input"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Detected {detectedCurrency} from {detectedRegion} — change anytime.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onboard-income" className="label">Monthly Income Goal</label>
                <input
                  id="onboard-income"
                  type="number"
                  min="0"
                  placeholder="4500"
                  value={form.monthlyIncomeTarget}
                  onChange={(e) => setForm((f) => ({ ...f, monthlyIncomeTarget: e.target.value }))}
                  className="input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="onboard-savings" className="label">Monthly Savings Goal</label>
                <input
                  id="onboard-savings"
                  type="number"
                  min="0"
                  placeholder="1200"
                  value={form.monthlySavingsTarget}
                  onChange={(e) => setForm((f) => ({ ...f, monthlySavingsTarget: e.target.value }))}
                  className="input tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onboard-goal" className="label">Primary Financial Goal (Optional)</label>
              <input
                id="onboard-goal"
                type="text"
                placeholder="e.g., Build a 6-month emergency fund"
                value={form.primaryGoal}
                onChange={(e) => setForm((f) => ({ ...f, primaryGoal: e.target.value }))}
                className="input"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="btn-secondary"
              >
                Skip for now
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving profile...' : 'Save & Open Dashboard'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
