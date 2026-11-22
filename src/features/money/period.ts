/**
 * Week and month periods in the phone's local time. Weeks start on Monday (as in Tunisia); months start on
 * the wallet's reset day (1-28). A period is [start, end): `end` is the first instant of the next period.
 */
export type PeriodKind = 'week' | 'month';

export interface Period {
  kind: PeriodKind;
  start: Date;
  end: Date;
}

export const DAY_MS = 86_400_000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
}

/** Whole calendar days from a to b (DST-safe). */
export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

function weekStart(d: Date): Date {
  const mondayIndex = (d.getDay() + 6) % 7;
  return addDays(startOfDay(d), -mondayIndex);
}

function monthStart(d: Date, resetDay: number): Date {
  const day = Math.min(Math.max(Math.round(resetDay), 1), 28);
  return d.getDate() >= day
    ? new Date(d.getFullYear(), d.getMonth(), day)
    : new Date(d.getFullYear(), d.getMonth() - 1, day);
}

/** The period containing `now`, moved by `offset` periods (-1 = previous, 1 = next). */
export function periodOf(kind: PeriodKind, now: Date, offset = 0, resetDay = 1): Period {
  if (kind === 'week') {
    const start = addDays(weekStart(now), offset * 7);
    return { kind, start, end: addDays(start, 7) };
  }
  const s = monthStart(now, resetDay);
  const start = new Date(s.getFullYear(), s.getMonth() + offset, s.getDate());
  return { kind, start, end: new Date(start.getFullYear(), start.getMonth() + 1, start.getDate()) };
}

export const previousPeriod = (p: Period, resetDay = 1) =>
  periodOf(p.kind, addDays(p.start, -1), 0, resetDay);
export const nextPeriod = (p: Period, resetDay = 1) => periodOf(p.kind, p.end, 0, resetDay);

export const daysInPeriod = (p: Period) => daysBetween(p.start, p.end);

export const isCurrent = (p: Period, now: Date) => now >= p.start && now < p.end;

/** Days from today to the end of the period, today included (0 once it is over). */
export function daysLeft(p: Period, now: Date): number {
  if (now >= p.end) return 0;
  if (now < p.start) return daysInPeriod(p);
  return daysBetween(now, p.end);
}

/** Days of the period already lived, today included (all of them for a past period). */
export function daysElapsed(p: Period, now: Date): number {
  if (now < p.start) return 0;
  if (now >= p.end) return daysInPeriod(p);
  return daysBetween(p.start, now) + 1;
}

export const inPeriod = (iso: string, p: Period) => {
  const t = Date.parse(iso);
  return t >= p.start.getTime() && t < p.end.getTime();
};
