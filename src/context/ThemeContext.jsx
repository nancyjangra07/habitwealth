import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { rememberAccount } from '../lib/alarm';

const THEME_STORAGE_KEY = 'hw_appearance';
const ThemeContext = createContext(null);

function readStoredAppearance() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function applyAppearanceToDom({ theme, accentColor, density }) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.classList.toggle('compact', density === 'compact');
  root.setAttribute('data-accent', accentColor || 'emerald');
}

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const stored = readStoredAppearance();

  const [appearance, setAppearanceState] = useState({
    theme: stored.theme || 'light',
    accentColor: stored.accentColor || 'emerald',
    density: stored.density || 'comfortable',
  });

  // Sync saved preferences when user logs in & remember account for quick switching
  useEffect(() => {
    if (user) {
      rememberAccount(user);
      const next = {
        theme: user.theme || 'light',
        accentColor: user.accentColor || 'emerald',
        density: user.density || 'comfortable',
      };
      setAppearanceState(next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  }, [user]);

  useEffect(() => {
    applyAppearanceToDom(appearance);
    if (appearance.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => applyAppearanceToDom(appearance);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }
  }, [appearance]);

  const setAppearance = useCallback((patch) => {
    setAppearanceState((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ ...appearance, setAppearance }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
