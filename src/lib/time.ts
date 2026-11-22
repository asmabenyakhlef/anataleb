import { type TFunction } from 'i18next';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "5 min ago", "in 3 h", "2 d ago": short relative times from the `time.*` keys. */
export function relativeTime(t: TFunction, iso: string, now: number = Date.now()): string {
  const diff = Date.parse(iso) - now;
  const abs = Math.abs(diff);
  const future = diff > 0;
  if (abs < MIN) return t('time.now');
  if (abs < HOUR) return t(future ? 'time.inMinutes' : 'time.minutes', { n: Math.round(abs / MIN) });
  if (abs < DAY) return t(future ? 'time.inHours' : 'time.hours', { n: Math.round(abs / HOUR) });
  return t(future ? 'time.inDays' : 'time.days', { n: Math.round(abs / DAY) });
}

export const localeOf = (lang: string) => (lang === 'ar' ? 'ar-TN' : lang === 'fr' ? 'fr-TN' : 'en-GB');

/** "Fri 27 Nov, 17:30" in the current language. */
export function formatDateTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(localeOf(lang), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDay(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(localeOf(lang), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatClock(iso: string, lang: string): string {
  return new Date(iso).toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' });
}

/** Whole days until a date (negative when past). */
export function daysUntil(iso: string, now: number = Date.now()): number {
  return Math.ceil((Date.parse(iso) - now) / DAY);
}
