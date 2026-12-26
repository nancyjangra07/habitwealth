import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sprout,
  TrendingUp,
  Flame,
  Target,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    occupation: '',
    currency: 'USD',
    monthlyIncomeTarget: '',
    monthlySavingsTarget: '',
  });

  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login(form.email, form.password);
        toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
        navigate(user.role === 'admin' ? '/admin' : '/dashboard');
      } else {
        const user = await register({
          ...form,
          monthlyIncomeTarget: Number(form.monthlyIncomeTarget) || 0,
          monthlySavingsTarget: Number(form.monthlySavingsTarget) || 0,
        });
        toast.success(`Account created! Welcome to HabitWealth, ${user.name.split(' ')[0]}.`);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role) => {
    setMode('login');
    setError('');
    if (role === 'admin') {
      setForm((f) => ({ ...f, email: 'admin@habitwealth.app', password: 'AdminPass123!' }));
    } else {
      setForm((f) => ({ ...f, email: 'alex@habitwealth.app', password: 'WealthPass123!' }));
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="relative overflow-hidden bg-slate-950 text-white lg:w-[48%] p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #168E61 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #D97706 0%, transparent 70%)' }}
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 shadow-lg">
              <Sprout className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-xl font-extrabold tracking-tight">
                Habit<span className="text-brand-400">Wealth</span>
              </p>
              <p className="text-[11px] font-medium uppercase tracking-widest text-slate-400">
                Financial Habit Builder
              </p>
            </div>
          </div>

          <h1 className="mt-10 text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
            Turn daily money habits into{' '}
            <span className="text-brand-400">lasting wealth growth.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm sm:text-base text-slate-300 leading-relaxed">
            Most apps only track where your money went. HabitWealth combines daily saving streaks,
            guided challenges, savings goals, and net worth analytics in one calm workspace.
          </p>
        </div>

        <div className="relative mt-10 grid gap-3 sm:grid-cols-2">
          {[
            { icon: Flame, title: 'Habit Streaks', desc: 'Daily, weekly & monthly check-ins with reminders' },
            { icon: TrendingUp, title: 'Net Worth Growth', desc: 'Assets, investments & liabilities tracked over time' },
            { icon: Target, title: 'Goal Milestones', desc: 'Visual progress & pace estimates for every target' },
            { icon: ShieldCheck, title: 'Private & Secure', desc: 'Salted scrypt passwords & signed HTTP-only sessions' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <Icon className="h-5 w-5 text-brand-400" />
                <p className="mt-2.5 text-sm font-bold text-white">{f.title}</p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>

        <p className="relative mt-8 text-xs text-slate-500">
          Phase 1 · Manual tracking platform designed for students &amp; young professionals.
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="card p-7 sm:p-8 shadow-soft">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {mode === 'login' ? 'Sign in to your account' : 'Build your financial profile'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Continue your saving streaks and review your wealth dashboard.'
                  : 'Start tracking expenses, habits, goals, and net worth in minutes.'}
              </p>
            </div>

            {/* Mode Switch */}
            <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Jordan Patel"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="input"
                  />
                </div>
              )}

              <div>
                <label className="label">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    className="input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label">Occupation</label>
                      <input
                        type="text"
                        placeholder="Student, Engineer..."
                        value={form.occupation}
                        onChange={(e) => setForm((f) => ({ ...f, occupation: e.target.value }))}
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Currency</label>
                      <select
                        value={form.currency}
                        onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                        className="input"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="INR">INR (₹)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                        <option value="CAD">CAD ($)</option>
                        <option value="AUD">AUD ($)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Monthly Income Goal</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="4500"
                        value={form.monthlyIncomeTarget}
                        onChange={(e) => setForm((f) => ({ ...f, monthlyIncomeTarget: e.target.value }))}
                        className="input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="label">Monthly Savings Goal</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="1200"
                        value={form.monthlySavingsTarget}
                        onChange={(e) => setForm((f) => ({ ...f, monthlySavingsTarget: e.target.value }))}
                        className="input tabular-nums"
                      />
                    </div>
                  </div>
                </>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                <span>{submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Helpful Demo Accounts */}
            <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Try Demo Accounts (Click to Fill)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('user')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-brand-400 hover:bg-brand-50/40"
                >
                  <p className="text-xs font-bold text-slate-900">Member Demo</p>
                  <p className="text-[11px] text-slate-500 truncate">alex@habitwealth.app</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-slate-400 hover:bg-slate-100/60"
                >
                  <p className="text-xs font-bold text-slate-900">Admin Demo</p>
                  <p className="text-[11px] text-slate-500 truncate">admin@habitwealth.app</p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
