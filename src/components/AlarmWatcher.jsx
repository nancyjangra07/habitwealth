import React, { useEffect, useState, useRef, useCallback } from 'react';
import { AlarmClock, CheckCircle2, Clock, X, Volume2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from './ui/Toast';
import { playAlarmTone, sendBrowserNotification, currentHHMM } from '../lib/alarm';
import { todayISO } from '../lib/format';

export default function AlarmWatcher() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeAlarm, setActiveAlarm] = useState(null);
  const firedRef = useRef(new Set());
  const snoozedRef = useRef(new Map()); // habitId -> timestamp ms
  const habitsRef = useRef([]);

  const fetchHabits = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api('/api/habits');
      habitsRef.current = data.reminders || [];
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    fetchHabits();
    const onRefresh = () => fetchHabits();
    const onPreview = (e) => {
      const sample = e.detail || {
        id: 'preview',
        name: 'Save $20 Into Emergency HYSA',
        frequency: 'daily',
        reminderTime: currentHHMM(),
        currentStreak: 18,
        isPreview: true,
      };
      if (user?.alarmSound !== false) {
        playAlarmTone(user?.alarmTone || 'chime', user?.alarmVolume ?? 70);
      }
      sendBrowserNotification('HabitWealth Alarm Preview', `Time for: ${sample.name}`);
      setActiveAlarm(sample);
    };

    window.addEventListener('hw:data-updated', onRefresh);
    window.addEventListener('hw:alarm-preview', onPreview);
    return () => {
      window.removeEventListener('hw:data-updated', onRefresh);
      window.removeEventListener('hw:alarm-preview', onPreview);
    };
  }, [fetchHabits, user]);

  useEffect(() => {
    if (!user || user.alarmEnabled === false || user.remindersEnabled === false) return;

    const tick = () => {
      const nowHHMM = currentHHMM();
      const today = todayISO();
      const nowMs = Date.now();

      for (const h of habitsRef.current) {
        if (!h.reminderTime) continue;

        const snoozeUntil = snoozedRef.current.get(h.id);
        const snoozeReady = snoozeUntil && nowMs >= snoozeUntil;
        const fireKey = `${today}:${h.id}:${h.reminderTime}`;
        const timeMatch = h.reminderTime === nowHHMM && !firedRef.current.has(fireKey);

        if (snoozeReady || timeMatch) {
          if (snoozeReady) snoozedRef.current.delete(h.id);
          if (timeMatch) firedRef.current.add(fireKey);

          if (user.alarmSound !== false) {
            playAlarmTone(user.alarmTone || 'chime', user.alarmVolume ?? 70);
          }
          sendBrowserNotification(
            'HabitWealth Reminder Alarm',
            `It's time for "${h.name}" (${h.currentStreak} streak)`
          );
          setActiveAlarm(h);
          break;
        }
      }
    };

    const interval = setInterval(tick, 15_000);
    return () => clearInterval(interval);
  }, [user]);

  const handleMarkDone = async () => {
    if (!activeAlarm) return;
    if (activeAlarm.isPreview) {
      toast.success('Alarm preview completed! Real habit alarms work the same way.');
      setActiveAlarm(null);
      return;
    }
    try {
      await api(`/api/habits/${activeAlarm.id}/toggle`, {
        method: 'POST',
        body: { date: todayISO() },
      });
      toast.success(`Completed "${activeAlarm.name}"! Streak updated.`);
      setActiveAlarm(null);
      window.dispatchEvent(new CustomEvent('hw:data-updated'));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSnooze = () => {
    if (!activeAlarm) return;
    const mins = user?.alarmSnoozeMin || 10;
    if (!activeAlarm.isPreview) {
      snoozedRef.current.set(activeAlarm.id, Date.now() + mins * 60_000);
    }
    toast.info(`Alarm snoozed for ${mins} minutes.`);
    setActiveAlarm(null);
  };

  if (!activeAlarm) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-amber-300/60 bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-amber-500 to-brand-600 px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 animate-bounce">
                <AlarmClock className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-100">
                  {activeAlarm.isPreview ? 'Alarm Preview' : 'Habit Reminder Alarm'}
                </p>
                <h3 id="alarm-title" className="text-lg font-extrabold leading-tight">
                  Time for your habit!
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlarm(null)}
              aria-label="Dismiss alarm"
              className="rounded-lg p-1 text-white/80 hover:bg-white/20 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-base font-bold text-slate-900">{activeAlarm.name}</p>
            <p className="mt-1 text-xs text-slate-600 capitalize">
              {activeAlarm.frequency} habit · Scheduled {activeAlarm.reminderTime} ·{' '}
              <strong className="text-amber-700">{activeAlarm.currentStreak} streak</strong>
            </p>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              Tone: <strong className="capitalize">{user?.alarmTone || 'chime'}</strong>
            </span>
            <button
              type="button"
              onClick={() => playAlarmTone(user?.alarmTone || 'chime', user?.alarmVolume ?? 70)}
              className="font-semibold text-brand-700 hover:underline"
            >
              Replay sound
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onClick={handleSnooze} className="btn-secondary">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Snooze {user?.alarmSnoozeMin || 10}m
            </button>
            <button type="button" onClick={handleMarkDone} className="btn-primary">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Mark Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
