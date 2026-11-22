/** 1 DT = 1000 millimes. All amounts in the system are integer millimes. */
export const MILLIMES_PER_DINAR = 1000;

export type MoneyLang = 'en' | 'ar' | 'fr';

export function dinarsToMillimes(dinars: number): number {
  return Math.round(dinars * MILLIMES_PER_DINAR);
}

export interface FormatMoneyOptions {
  /** Drop trailing zeros: 86500 → "86.5 DT", 12000 → "12 DT". Default false (3 decimals, Tunisian style). */
  compact?: boolean;
  /** Always show the sign: "+12.500 DT" / "−4.200 DT". */
  signed?: boolean;
}

/**
 * Formats millimes for display, always with "DT" (the label Tunisian students use everywhere).
 * English and Darija: 1,240.500 DT. French: 1 240,500 DT. Digits stay Latin, as on Tunisian receipts.
 */
export function formatMoney(
  millimes: number,
  lang: MoneyLang | string = 'en',
  opts: FormatMoneyOptions = {},
): string {
  const fr = lang === 'fr';
  const abs = Math.abs(Math.round(millimes));
  const whole = Math.floor(abs / MILLIMES_PER_DINAR);
  let rest = String(abs % MILLIMES_PER_DINAR).padStart(3, '0');
  if (opts.compact) rest = rest.replace(/0+$/, '');
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, fr ? ' ' : ',');
  const number = rest ? `${grouped}${fr ? ',' : '.'}${rest}` : grouped;
  const sign = millimes < 0 ? '−' : opts.signed && millimes > 0 ? '+' : '';
  return `${sign}${number} DT`;
}

/** @deprecated Use formatMoney. Kept for the profile budget presets. */
export const formatMillimes = (millimes: number, lang: MoneyLang = 'en') => formatMoney(millimes, lang);

/**
 * Parses what a student types into an amount field: "12", "12.5", "12,500", " 3,2 ". Returns millimes, or
 * null when it is not a positive amount with at most 3 decimals.
 */
export function parseAmount(text: string): number | null {
  const t = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{0,3})?$/.test(t)) return null;
  const millimes = Math.round(Number(t) * MILLIMES_PER_DINAR);
  return millimes > 0 ? millimes : null;
}
