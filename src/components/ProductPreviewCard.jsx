import React from 'react';
import { Flame, TrendingUp, Target, CheckCircle2 } from 'lucide-react';
import { detectCurrencyFromLocale, formatCurrency } from '../lib/format';

const PREVIEW_SAMPLES = {
  USD: { netWorth: 46710, saved: 11400, target: 15000, daily: 20 },
  INR: { netWorth: 845000, saved: 228000, target: 300000, daily: 500 },
  EUR: { netWorth: 42800, saved: 10640, target: 14000, daily: 20 },
  GBP: { netWorth: 36900, saved: 9120, target: 12000, daily: 15 },
  CAD: { netWorth: 62400, saved: 15200, target: 20000, daily: 25 },
  AUD: { netWorth: 68900, saved: 16720, target: 22000, daily: 25 },
};

export default function ProductPreviewCard({ compact = false }) {
  const currency = detectCurrencyFromLocale();
  const sample = PREVIEW_SAMPLES[currency] || PREVIEW_SAMPLES.USD;

  return (
    <div
      className={`rounded-2xl border border-white/15 bg-slate-900/75 shadow-2xl backdrop-blur-md ${
        compact ? 'p-4' : 'p-5'
      }`}
      aria-label="Preview of the HabitWealth dashboard showing net worth trend, active streak, and savings goal"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Sample Net Worth
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-white tabular-nums">
              {formatCurrency(sample.netWorth, currency)}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
              <TrendingUp className="h-3 w-3" aria-hidden="true" /> +12.4%
            </span>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          <span>18-day streak</span>
        </div>
      </div>

      {/* Sparkline SVG (zero chart library overhead) */}
      <div className="mt-4 h-16 w-full rounded-xl bg-white/[0.03] px-2 pt-2">
        <svg
          viewBox="0 0 320 56"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Upward net worth trend over six months"
        >
          <defs>
            <linearGradient id="previewSparkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 44 L54 39 L108 33 L162 27 L216 21 L270 13 L320 6 L320 56 L0 56 Z"
            fill="url(#previewSparkGrad)"
          />
          <path
            d="M0 44 L54 39 L108 33 L162 27 L216 21 L270 13 L320 6"
            fill="none"
            stroke="#34D399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="320" cy="6" r="4" fill="#34D399" />
          <circle cx="320" cy="6" r="8" fill="#34D399" fillOpacity="0.22" />
        </svg>
      </div>

      {/* Bottom goal + daily check-in */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
              <Target className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Emergency Fund
            </span>
            <span className="font-bold text-emerald-300 tabular-nums">76%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[76%] rounded-full bg-emerald-400" />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
            {formatCurrency(sample.saved, currency)} of {formatCurrency(sample.target, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 flex flex-col justify-between">
          <p className="text-[11px] font-semibold text-slate-200">Today’s Habits</p>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Save {formatCurrency(sample.daily, currency)} to savings</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="truncate">Log daily expenses</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
