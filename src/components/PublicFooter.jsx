import React from 'react';
import { Link } from 'react-router-dom';

export default function PublicFooter({ dark = false }) {
  const linkClass = dark
    ? 'text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded px-1'
    : 'text-slate-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded px-1';
  const textClass = dark ? 'text-slate-300' : 'text-slate-600';

  return (
    <footer
      className={`border-t px-6 py-6 text-xs ${
        dark ? 'border-white/10 bg-slate-950/80' : 'border-slate-200/80 bg-white'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
        <p className={textClass}>
          © {new Date().getFullYear()} HabitWealth · Manual tracking · No bank linking required
        </p>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Link to="/about" className={linkClass}>About</Link>
          <Link to="/privacy" className={linkClass}>Privacy Policy</Link>
          <Link to="/terms" className={linkClass}>Terms of Service</Link>
          <Link to="/contact" className={linkClass}>Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
