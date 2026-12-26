function formatDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayStr() {
  return formatDate(new Date());
}

function currentMonthStr() {
  return todayStr().slice(0, 7);
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return formatDate(dt);
}

function addMonths(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function isoWeekKey(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function periodKeyForDate(frequency, dateStr) {
  if (frequency === 'weekly') return isoWeekKey(dateStr);
  if (frequency === 'monthly') return dateStr.slice(0, 7);
  return dateStr;
}

function prevPeriodKey(frequency, key) {
  if (frequency === 'daily') {
    return addDays(key, -1);
  }
  if (frequency === 'monthly') {
    return addMonths(key, -1);
  }
  // weekly: YYYY-W##
  const [yearStr, weekStr] = key.split('-W');
  const year = Number(yearStr);
  const week = Number(weekStr);
  if (week > 1) {
    return `${year}-W${String(week - 1).padStart(2, '0')}`;
  }
  // Dec 28 is always in the last ISO week of the previous year
  return isoWeekKey(`${year - 1}-12-28`);
}

function computeHabitStats(frequency, periodKeys, referenceDateStr = todayStr()) {
  const keySet = new Set(periodKeys);
  const currentKey = periodKeyForDate(frequency, referenceDateStr);
  const previousKey = prevPeriodKey(frequency, currentKey);
  const completedCurrent = keySet.has(currentKey);

  // Current streak: count backwards from currentKey if completed, else from previousKey
  let currentStreak = 0;
  let cursor = completedCurrent ? currentKey : keySet.has(previousKey) ? previousKey : null;
  while (cursor && keySet.has(cursor)) {
    currentStreak += 1;
    cursor = prevPeriodKey(frequency, cursor);
  }

  // Best streak: sort all unique keys ascending and walk consecutive periods
  const sorted = [...keySet].sort();
  let bestStreak = 0;
  let run = 0;
  let prev = null;
  for (const k of sorted) {
    if (prev && prevPeriodKey(frequency, k) === prev) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prev = k;
  }

  // Completion rate over recent window (30 days / 12 weeks / 6 months)
  const windowSize = frequency === 'daily' ? 30 : frequency === 'weekly' ? 12 : 6;
  let hits = 0;
  let checkKey = currentKey;
  for (let i = 0; i < windowSize; i += 1) {
    if (keySet.has(checkKey)) hits += 1;
    checkKey = prevPeriodKey(frequency, checkKey);
  }
  const completionRate = Math.round((hits / windowSize) * 100);

  return {
    currentPeriodKey: currentKey,
    completedCurrent,
    currentStreak,
    bestStreak,
    completionRate,
    windowSize,
    totalCompletions: keySet.size,
  };
}

function isValidDateStr(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str) && !Number.isNaN(Date.parse(str));
}

function isValidMonthStr(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}$/.test(str);
}

module.exports = {
  formatDate,
  todayStr,
  currentMonthStr,
  addDays,
  addMonths,
  isoWeekKey,
  periodKeyForDate,
  prevPeriodKey,
  computeHabitStats,
  isValidDateStr,
  isValidMonthStr,
};
