const CURRENCY_LOCALE = {
  USD: 'en-US',
  INR: 'en-IN',
  EUR: 'de-DE',
  GBP: 'en-GB',
  CAD: 'en-CA',
  AUD: 'en-AU',
};

export function formatCurrency(value, currency = 'USD', { compact = false, decimals = 0 } = {}) {
  const num = Number(value || 0);
  const locale = CURRENCY_LOCALE[currency] || 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : Math.max(decimals, Number.isInteger(num) ? 0 : 2),
  }).format(num);
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function formatMonthLong(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const raw = dateStr.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return dateStr;
  const [y, m, d] = raw.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthISO() {
  return todayISO().slice(0, 7);
}

export function getInitials(name) {
  if (!name) return 'HW';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', label: 'USD ($) — United States' },
  { code: 'INR', label: 'INR (₹) — India' },
  { code: 'EUR', label: 'EUR (€) — Eurozone' },
  { code: 'GBP', label: 'GBP (£) — United Kingdom' },
  { code: 'CAD', label: 'CAD ($) — Canada' },
  { code: 'AUD', label: 'AUD ($) — Australia' },
];

const EURO_REGIONS = new Set([
  'AT', 'BE', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'HR', 'IE',
  'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK', 'ES',
]);

const EURO_TZ_PREFIXES = [
  'Europe/Berlin', 'Europe/Paris', 'Europe/Madrid', 'Europe/Rome',
  'Europe/Amsterdam', 'Europe/Brussels', 'Europe/Vienna', 'Europe/Dublin',
  'Europe/Lisbon', 'Europe/Helsinki', 'Europe/Athens', 'Europe/Luxembourg',
  'Europe/Bratislava', 'Europe/Ljubljana', 'Europe/Tallinn', 'Europe/Riga',
  'Europe/Vilnius', 'Europe/Malta', 'Europe/Nicosia', 'Europe/Zagreb',
];

/**
 * Detect the user's likely currency from browser timezone & locale (zero IP/external calls).
 */
export function detectCurrencyFromLocale() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'INR';
    if (tz === 'Europe/London' || tz === 'Europe/Belfast') return 'GBP';
    if (tz.startsWith('Australia/')) return 'AUD';
    if (
      tz === 'America/Toronto' ||
      tz === 'America/Vancouver' ||
      tz === 'America/Montreal' ||
      tz === 'America/Edmonton' ||
      tz === 'America/Winnipeg' ||
      tz === 'America/Halifax'
    ) {
      return 'CAD';
    }
    if (EURO_TZ_PREFIXES.some((prefix) => tz === prefix)) return 'EUR';

    const locales = [...(navigator.languages || []), navigator.language].filter(Boolean);
    for (const loc of locales) {
      const region = loc.split(/[-_]/)[1]?.toUpperCase();
      if (!region) continue;
      if (region === 'IN') return 'INR';
      if (region === 'GB' || region === 'UK') return 'GBP';
      if (region === 'AU') return 'AUD';
      if (region === 'CA') return 'CAD';
      if (region === 'US') return 'USD';
      if (EURO_REGIONS.has(region)) return 'EUR';
    }
  } catch {
    // fallback safely
  }
  return 'USD';
}

export function getDetectedRegionName() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz) return tz.replaceAll('_', ' ');
    return navigator.language || 'your browser locale';
  } catch {
    return 'your region';
  }
}

export const CHART_COLORS = [
  '#0D6E52',
  '#0E7490',
  '#D97706',
  '#4F46E5',
  '#DC2626',
  '#7C3AED',
  '#059669',
  '#64748B',
];
