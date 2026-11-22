const DAY_MS = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Whole days between the snapshot anchor and today, in ms. Shifting by whole days keeps every
 * time of day (a ride at 17:30 stays at 17:30).
 */
export function dayShiftMs(anchorIso: string, now: Date): number {
  const days = Math.round(
    (startOfUtcDay(now).getTime() - startOfUtcDay(new Date(anchorIso)).getTime()) / DAY_MS,
  );
  return days * DAY_MS;
}

/** Deep copy of `value` with every ISO date string moved by `ms`. */
export function shiftDates<T>(value: T, ms: number): T {
  if (typeof value === 'string') {
    return (ISO_RE.test(value) ? new Date(Date.parse(value) + ms).toISOString() : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => shiftDates(v, ms)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = shiftDates(v, ms);
    return out as T;
  }
  return value;
}
