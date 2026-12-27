import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout,
  TrendingUp,
  Flame,
  Target,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';
import { detectCurrencyFromLocale } from '../lib/format';
import ProductPreviewCard from '../components/ProductPreviewCard';
import PublicFooter from '../components/PublicFooter';

const SHOW_ADMIN_DEMO = import.meta.env.VITE_SHOW_ADMIN_DEMO === 'true';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot'
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [forgotSent, setForgotSent] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  });

  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const passwordRules = [
    { key: 'length', label: 'At least 8 characters', met: form.password.length >= 8 },
    { key: 'letter', label: 'Contains a letter (a–z)', met: /[a-zA-Z]/.test(form.password) },
    { key: 'number', label: 'Contains a number (0–9)', met: /\d/.test(form.password) },
  ];

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setFieldErrors({});
    setForgotSent('');
    setShowPassword(false);
  };

  const validate = () => {
    const errs = {};
    if (mode === 'register' && form.name.trim().length < 2) {
      errs.name = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (mode === 'login' && !form.password) {
      errs.password = 'Please enter your password.';
    }
    if (mode === 'register' && form.password.length < 8) {
      errs.password = 'Password must be at least 8 characters long.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSent('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const res = await api('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: form.email.trim() },
        });
        setForgotSent(res.message);
      } else if (mode === 'login') {
        const user = await login(form.email.trim(), form.password);
        toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
        navigate(user.role === 'admin' ? '/admin' : '/dashboard');
      } else {
        const user = await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          currency: detectCurrencyFromLocale(),
        });
        toast.success(`Welcome to HabitWealth, ${user.name.split(' ')[0]}!`);
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role) => {
    switchMode('login');
    if (role === 'admin') {
      setForm((f) => ({ ...f, email: 'admin@habitwealth.app', password: 'AdminPass123!' }));
    } else {
      setForm((f) => ({ ...f, email: 'alex@habitwealth.app', password: 'WealthPass123!' }));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {/* Compact Brand Header (visible on mobile so form sits above the fold) */}
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3.5 lg:hidden">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Sprout className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            Habit<span className="text-brand-600">Wealth</span>
          </span>
        </Link>
        <Link
          to="/"
          className="text-xs font-semibold text-slate-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded px-2 py-1"
        >
          Overview
        </Link>
      </header>

      <main className="flex flex-1 flex-col-reverse lg:flex-row">
        {/* Brand & Visual Product Showcase Panel (right-hand order on mobile = BELOW form; LEFT on desktop) */}
        <section
          aria-label="About HabitWealth"
          className="relative overflow-hidden bg-slate-950 text-white hero-grid lg:w-[50%] px-6 py-10 sm:px-10 lg:px-14 lg:py-12 flex flex-col justify-between"
        >
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
            style={{ background: 'radial-gradient(circle, #168E61 0%, transparent 70%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full opacity-20 blur-3xl"
            style={{ background: 'radial-gradient(circle, #D97706 0%, transparent 70%)' }}
          />

          <div className="relative">
            {/* Desktop brand mark inside hero */}
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 shadow-lg">
                <Sprout className="h-6 w-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xl font-extrabold tracking-tight text-white">
                  Habit<span className="text-emerald-400">Wealth</span>
                </p>
                <p className="text-[11px] font-medium uppercase tracking-widest text-slate-300">
                  Financial Habit Builder
                </p>
              </div>
            </Link>

            <h1 className="lg:mt-8 text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight">
              Turn daily money habits into{' '}
              <span className="text-emerald-400">lasting wealth growth.</span>
            </h1>
            <p className="mt-3 max-w-lg text-sm sm:text-base text-slate-300 leading-relaxed">
              Combine daily saving streaks, guided challenges, savings goals, and net worth
              analytics in one calm, private workspace.
            </p>

            {/* Visual product preview card */}
            <div className="mt-6 lg:mt-7">
              <ProductPreviewCard compact />
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { icon: Flame, title: 'Habit Streaks', desc: 'Daily, weekly & monthly check-ins with reminders' },
              { icon: TrendingUp, title: 'Net Worth Growth', desc: 'Assets, investments & liabilities over time' },
              { icon: Target, title: 'Goal Milestones', desc: 'Visual progress & pace estimates per goal' },
              { icon: ShieldCheck, title: 'Private & Secure', desc: 'Salted scrypt hashing & HTTP-only sessions' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <p className="text-sm font-bold text-white">{f.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>

          <p className="relative mt-6 text-xs text-slate-300">
            Manual tracking · No bank linking required · Built for students &amp; young professionals.
          </p>
        </section>

        {/* Auth Form Column (FIRST above the fold on mobile; RIGHT on desktop) */}
        <section
          aria-label={mode === 'login' ? 'Sign in form' : mode === 'register' ? 'Create account form' : 'Reset password form'}
          className="flex flex-1 flex-col items-center justify-center px-5 py-8 sm:p-10"
        >
          <div className="w-full max-w-md">
            <div className="card p-6 sm:p-8 shadow-soft">
              {mode === 'forgot' ? (
                <>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded px-1 py-0.5"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Sign In
                  </button>
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Reset your password
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Enter the email address associated with your account and we’ll queue reset instructions.
                  </p>
                </>
              ) : (
                <>
                  <div className="mb-5">
                    <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                      {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600">
                      {mode === 'login'
                        ? 'Continue your saving streaks and review your wealth dashboard.'
                        : 'Get started in seconds — set goals and preferences right after.'}
                    </p>
                  </div>

                  {/* Accessible Animated Tab Switch */}
                  <div
                    role="tablist"
                    aria-label="Authentication mode"
                    className="relative mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm transition-transform duration-200 ease-out ${
                        mode === 'register' ? 'translate-x-full' : 'translate-x-0'
                      }`}
                    />
                    <button
                      type="button"
                      role="tab"
                      id="tab-login"
                      aria-selected={mode === 'login'}
                      aria-controls="auth-form-panel"
                      onClick={() => switchMode('login')}
                      className={`relative z-10 rounded-lg py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                        mode === 'login' ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      role="tab"
                      id="tab-register"
                      aria-selected={mode === 'register'}
                      aria-controls="auth-form-panel"
                      onClick={() => switchMode('register')}
                      className={`relative z-10 rounded-lg py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                        mode === 'register' ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                </>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              {forgotSent && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 leading-relaxed"
                >
                  <p className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" aria-hidden="true" />
                    Request received
                  </p>
                  <p className="mt-1 text-xs">{forgotSent}</p>
                </div>
              )}

              <form
                id="auth-form-panel"
                role={mode === 'forgot' ? undefined : 'tabpanel'}
                aria-labelledby={mode === 'login' ? 'tab-login' : mode === 'register' ? 'tab-register' : undefined}
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4"
              >
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="label">Full Name</label>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="Jordan Patel"
                      value={form.name}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, name: e.target.value }));
                        if (fieldErrors.name) setFieldErrors((fe) => ({ ...fe, name: undefined }));
                      }}
                      className={`input ${fieldErrors.name ? 'input-error' : ''}`}
                    />
                    {fieldErrors.name && (
                      <p id="auth-name-error" className="mt-1 text-xs font-medium text-rose-700">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="label">Email Address</label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={form.email}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, email: e.target.value }));
                      if (fieldErrors.email) setFieldErrors((fe) => ({ ...fe, email: undefined }));
                    }}
                    className={`input ${fieldErrors.email ? 'input-error' : ''}`}
                  />
                  {fieldErrors.email && (
                    <p id="auth-email-error" className="mt-1 text-xs font-medium text-rose-700">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="label !mb-0">Password</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded px-1"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        required
                        minLength={mode === 'register' ? 8 : 1}
                        placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                        value={form.password}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={
                          fieldErrors.password
                            ? 'auth-password-error'
                            : mode === 'register'
                            ? 'auth-password-rules'
                            : undefined
                        }
                        onChange={(e) => {
                          setForm((f) => ({ ...f, password: e.target.value }));
                          if (fieldErrors.password) setFieldErrors((fe) => ({ ...fe, password: undefined }));
                        }}
                        className={`input pr-11 ${fieldErrors.password ? 'input-error' : ''}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p id="auth-password-error" className="mt-1 text-xs font-medium text-rose-700">
                        {fieldErrors.password}
                      </p>
                    )}

                    {/* Live password checklist for Create Account */}
                    {mode === 'register' && (
                      <ul id="auth-password-rules" className="mt-2.5 space-y-1" aria-label="Password requirements">
                        {passwordRules.map((rule) => (
                          <li
                            key={rule.key}
                            className={`flex items-center gap-1.5 text-xs ${
                              rule.met ? 'text-brand-700 font-medium' : 'text-slate-500'
                            }`}
                          >
                            {rule.met ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />
                            )}
                            <span>{rule.label}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Please wait…</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Sign In'
                          : mode === 'register'
                          ? 'Create Account'
                          : 'Send Reset Instructions'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {/* Demo Section: ONLY shown on Sign In tab; Admin demo gated off in public production */}
              {mode === 'login' && (
                <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    Try Live Demo
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Fill sample credentials to explore a populated wealth dashboard, habits, and goals.
                  </p>
                  <div className={`mt-3 grid grid-cols-1 gap-2 ${SHOW_ADMIN_DEMO ? 'sm:grid-cols-2' : ''}`}>
                    <button
                      type="button"
                      onClick={() => fillDemo('user')}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition hover:border-brand-400 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <p className="text-xs font-bold text-slate-900">Member Live Demo</p>
                      <p className="text-xs text-slate-600 break-all">alex@habitwealth.app</p>
                    </button>
                    {SHOW_ADMIN_DEMO && (
                      <button
                        type="button"
                        onClick={() => fillDemo('admin')}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition hover:border-slate-400 hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <p className="text-xs font-bold text-slate-900">Admin Demo (Dev)</p>
                        <p className="text-xs text-slate-600 break-all">admin@habitwealth.app</p>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <p className="mt-5 text-center text-xs text-slate-600">
                By continuing, you agree to our{' '}
                <Link to="/terms" className="font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
