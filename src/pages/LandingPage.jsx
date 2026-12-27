import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ArrowRight,
  Flame,
  TrendingUp,
  Target,
  ShieldCheck,
  Wallet,
  CalendarCheck2,
} from 'lucide-react';
import ProductPreviewCard from '../components/ProductPreviewCard';
import PublicFooter from '../components/PublicFooter';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Habit<span className="text-brand-600">Wealth</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
            <Link to="/about" className="hidden sm:inline-block rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              About
            </Link>
            <Link to="/login" className="btn-secondary !py-2 !px-3.5 text-sm">
              Sign In
            </Link>
            <Link to="/register" className="btn-primary !py-2 !px-4 text-sm">
              Get Started
              <ArrowRight className="h-4 w-4 hidden sm:inline" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-slate-950 text-white hero-grid">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
            style={{ background: 'radial-gradient(circle, #168E61 0%, transparent 70%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ background: 'radial-gradient(circle, #D97706 0%, transparent 70%)' }}
          />

          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Manual tracking · No bank linking required
              </p>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
                Turn daily money habits into{' '}
                <span className="text-emerald-400">lasting wealth growth.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base text-slate-300 leading-relaxed">
                Built for students and young professionals. Combine saving streaks, spending
                discipline, clear goal targets, and net worth analytics in one calm, private workspace.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link to="/register" className="btn-primary px-6 py-3 text-sm sm:text-base">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:text-base"
                >
                  Sign In / Try Live Demo
                </Link>
              </div>
              <p className="mt-4 text-xs text-slate-300">
                No credit card · No bank credentials · Export your data anytime
              </p>
            </div>

            <div className="lg:col-span-6">
              <ProductPreviewCard />
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20" aria-labelledby="features-heading">
          <div className="max-w-2xl">
            <h2 id="features-heading" className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need to build consistent wealth habits
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Traditional budgeting tools only show where money went. HabitWealth helps you stay
              consistent every single week and see the compounding payoff.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Flame,
                title: 'Habit Streaks & Challenges',
                desc: 'Track daily, weekly, and monthly routines with streak counters, clickable 28-day heatmaps, and sprint challenges.',
                accent: 'bg-amber-50 text-amber-600',
              },
              {
                icon: Wallet,
                title: 'Income & Expense Ledger',
                desc: 'Categorize spending, generate monthly reports, and export CSV summaries without sharing bank passwords.',
                accent: 'bg-brand-50 text-brand-600',
              },
              {
                icon: Target,
                title: 'Savings Goal Milestones',
                desc: 'Visualize completion percentage, monthly contribution pace, and deposit history for every goal.',
                accent: 'bg-sky-50 text-sky-600',
              },
              {
                icon: TrendingUp,
                title: 'Net Worth Analytics',
                desc: 'Track cash, savings, ETFs, retirement accounts, and liabilities with a built-in compound growth simulator.',
                accent: 'bg-indigo-50 text-indigo-600',
              },
              {
                icon: CalendarCheck2,
                title: 'Smart Habit Reminders',
                desc: 'In-app reminder bell and optional browser notifications nudge you before your streak resets.',
                accent: 'bg-emerald-50 text-emerald-700',
              },
              {
                icon: ShieldCheck,
                title: 'Private by Design',
                desc: 'Per-user salted scrypt password hashing, HTTP-only signed sessions, strict data isolation, and JSON export.',
                accent: 'bg-slate-100 text-slate-700',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="card p-6 transition hover:border-slate-300">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-3xl bg-brand-700 px-6 py-10 text-center text-white sm:px-12 sm:py-12">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Start your first saving streak today
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-brand-100 sm:text-base">
              Create your account in under 30 seconds — or explore the interactive demo right away.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-brand-800 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Create Free Account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className="inline-flex items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Try Live Demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
