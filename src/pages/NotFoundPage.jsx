import React from 'react';
import { Link } from 'react-router-dom';
import { Sprout, ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PublicFooter from '../components/PublicFooter';

export default function NotFoundPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Habit<span className="text-brand-600">Wealth</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="card max-w-md w-full p-8 text-center shadow-soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Compass className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-widest text-brand-700">Error 404</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Page not found
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            The page you’re looking for doesn’t exist or may have moved. Head back to continue tracking your financial habits.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Link to={user ? '/dashboard' : '/'} className="btn-primary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {user ? 'Go to Dashboard' : 'Back to Home'}
            </Link>
            {!user && (
              <Link to="/login" className="btn-secondary">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
