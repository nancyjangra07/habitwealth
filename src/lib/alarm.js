let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Play a pleasant Web Audio API alarm tone (zero external audio files needed, CSP-safe).
 * @param {'chime' | 'bell' | 'pulse'} tone
 * @param {number} volume 0-100
 */
export function playAlarmTone(tone = 'chime', volume = 70) {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const gainLevel = Math.max(0, Math.min(1, Number(volume) / 100)) * 0.25;
  if (gainLevel <= 0) return false;

  const now = ctx.currentTime;
  const playNote = (freq, start, duration, type = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + duration + 0.02);
  };

  if (tone === 'bell') {
    playNote(880, 0, 0.45, 'triangle');
    playNote(1320, 0.02, 0.35, 'sine');
    playNote(880, 0.52, 0.55, 'triangle');
    playNote(1320, 0.54, 0.45, 'sine');
  } else if (tone === 'pulse') {
    playNote(740, 0, 0.16, 'square');
    playNote(740, 0.22, 0.16, 'square');
    playNote(988, 0.44, 0.26, 'square');
  } else {
    // gentle ascending chime
    playNote(523.25, 0, 0.4, 'sine');
    playNote(659.25, 0.18, 0.45, 'sine');
    playNote(783.99, 0.36, 0.6, 'sine');
  }
  return true;
}

export function sendBrowserNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
    });
    return true;
  } catch {
    return false;
  }
}

// Recent Accounts storage (metadata only — NEVER stores passwords!)
const RECENT_KEY = 'hw_recent_accounts';

export function getRecentAccounts() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberAccount(user) {
  if (!user?.email) return;
  try {
    const existing = getRecentAccounts().filter((a) => a.email !== user.email);
    const updated = [
      {
        email: user.email,
        name: user.name || user.email,
        role: user.role || 'user',
        avatarColor: user.avatarColor || '#0D6E52',
        lastUsedAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

export function removeRecentAccount(email) {
  try {
    const filtered = getRecentAccounts().filter((a) => a.email !== email);
    localStorage.setItem(RECENT_KEY, JSON.stringify(filtered));
    return filtered;
  } catch {
    return [];
  }
}

export function currentHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
