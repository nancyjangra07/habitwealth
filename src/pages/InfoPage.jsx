import React from 'react';
import { Link } from 'react-router-dom';
import { Sprout, ArrowLeft, ShieldCheck, Mail, Info, FileText } from 'lucide-react';
import PublicFooter from '../components/PublicFooter';

const PAGES = {
  privacy: {
    icon: ShieldCheck,
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'No Bank Credentials Required',
        body: 'HabitWealth uses manual entry for all income, expenses, habits, goals, and asset balances. We never ask for, connect to, or store your bank logins or payment card numbers.',
      },
      {
        heading: 'Data You Provide & Security',
        body: 'Passwords are protected with per-user salted scrypt hashing, and sessions use signed HTTP-only cookies. All financial entries are isolated to your account and accessible only when authenticated.',
      },
      {
        heading: 'Your Data Control',
        body: 'You can export your complete dataset in JSON or CSV format directly from your Profile & Feedback page or Expense Ledger at any time. Demo environments may periodically reset sample data.',
      },
    ],
  },
  terms: {
    icon: FileText,
    title: 'Terms of Service',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Educational & Tracking Purpose Only',
        body: 'HabitWealth is a personal habit-building and manual financial tracking tool. Nothing in this application constitutes licensed financial, investment, tax, or legal advice.',
      },
      {
        heading: 'Illustrative Projections',
        body: 'Calculations such as the Compound Wealth Growth Simulator and savings pace estimates depend strictly on the numbers you supply and are provided for planning and educational illustration only.',
      },
      {
        heading: 'Acceptable Use',
        body: 'You agree not to attempt unauthorized access to other users’ records, disrupt service availability, or misuse the feedback submission system.',
      },
    ],
  },
  about: {
    icon: Info,
    title: 'About HabitWealth',
    updated: 'Built for students & young professionals',
    sections: [
      {
        heading: 'Why We Built HabitWealth',
        body: 'Most personal finance apps focus only on categorizing past spending or displaying market charts. HabitWealth bridges behavioral psychology and wealth tracking—pairing daily streaks and reminders directly with long-term net worth growth.',
      },
      {
        heading: 'Core Capabilities',
        body: 'HabitWealth offers an income & expense ledger with CSV export, daily/weekly/monthly habit tracking with streaks and 28-day heatmaps, savings goal pace tracking, net worth & investment analytics, and a role-protected admin management panel.',
      },
      {
        heading: 'Transparent Architecture',
        body: 'Powered by React, Tailwind CSS, Express.js, and SQLite with strict input validation, security headers, and zero third-party ad trackers.',
      },
    ],
  },
  contact: {
    icon: Mail,
    title: 'Contact & Support',
    updated: 'We respond within 1–2 business days',
    sections: [
      {
        heading: 'In-App Support Tickets',
        body: 'Already signed in? Submit bug reports, feature requests, or general feedback directly from Profile & Feedback—tickets appear immediately in the platform administrator’s triage queue.',
      },
      {
        heading: 'Email Contact',
        body: 'For inquiries regarding HabitWealth, privacy requests, or project feedback, reach out to support@habitwealth.app.',
      },
      {
        heading: 'Account & Demo Notes',
        body: 'Note that automated email delivery (SMTP) is disabled in the public portfolio/demo deployment. To explore the platform safely, use the Try Live Demo option on the Sign In page.',
      },
    ],
  },
};

export default function InfoPage({ type = 'about' }) {
  const page = PAGES[type] || PAGES.about;
  const Icon = page.icon;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Habit<span className="text-brand-600">Wealth</span>
            </span>
          </Link>
          <Link to="/" className="btn-secondary !py-2 !px-3.5 text-xs sm:text-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <article className="card p-7 sm:p-10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">{page.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{page.updated}</p>

          <div className="mt-8 space-y-6">
            {page.sections.map((s) => (
              <section key={s.heading}>
                <h2 className="text-base font-bold text-slate-900">{s.heading}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.body}</p>
              </section>
            ))}
          </div>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
