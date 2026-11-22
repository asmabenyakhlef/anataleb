import type Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { MONEY_CATEGORIES, type MoneyCategory } from '@/data/schemas';
import { formatMoney, type FormatMoneyOptions } from '@/lib/money';
import { localeOf } from '@/lib/time';
import { useTheme } from '@/theme';
import { type Period } from './period';

export const CATEGORY_ICON: Record<MoneyCategory, keyof typeof Ionicons.glyphMap> = {
  food: 'restaurant',
  transport: 'bus',
  rent_bills: 'home',
  study: 'book',
  phone_internet: 'phone-portrait',
  leisure: 'game-controller',
  health: 'medkit',
  other: 'ellipsis-horizontal',
};

/** Chart colors: the brand colors first, then a few flat extras that stay readable on cream and on navy. */
const CATEGORY_COLORS = {
  light: {
    food: '#EFB057',
    transport: '#526984',
    rent_bills: '#1E3349',
    study: '#3E8E6A',
    phone_internet: '#8E7CC3',
    leisure: '#E07A63',
    health: '#3F93B5',
    other: '#B8C3CD',
  },
  dark: {
    food: '#EFB057',
    transport: '#8FA6C1',
    rent_bills: '#FCF6EC',
    study: '#5FB58C',
    phone_internet: '#B3A4E0',
    leisure: '#E07A63',
    health: '#6CC0E0',
    other: '#7F8FA0',
  },
} satisfies Record<'light' | 'dark', Record<MoneyCategory, string>>;

export function useCategoryColors(): Record<MoneyCategory, string> {
  const { scheme } = useTheme();
  return CATEGORY_COLORS[scheme];
}

export { MONEY_CATEGORIES };

/** Money in the current language, always with DT. */
export function useMoneyFormat() {
  const { i18n } = useTranslation();
  return useCallback(
    (millimes: number, opts?: FormatMoneyOptions) => formatMoney(millimes, i18n.language, opts),
    [i18n.language],
  );
}

/** "10–16 Nov" for a week, "November 2026" (or "5 Nov – 4 Dec") for a budget month. */
export function periodLabel(p: Period, lang: string): string {
  const locale = localeOf(lang);
  const last = new Date(p.end.getFullYear(), p.end.getMonth(), p.end.getDate() - 1);
  if (p.kind === 'month' && p.start.getDate() === 1) {
    return p.start.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  }
  const sameMonth = p.start.getMonth() === last.getMonth();
  const from = p.start.toLocaleDateString(
    locale,
    sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' },
  );
  const to = last.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  return `${from} – ${to}`;
}

/** Short weekday or day number for chart axes. */
export function dayTick(d: Date, lang: string, kind: 'weekday' | 'day'): string {
  return kind === 'weekday'
    ? d.toLocaleDateString(localeOf(lang), { weekday: 'narrow' })
    : String(d.getDate());
}

export function dayHeader(d: Date, lang: string): string {
  return d.toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long' });
}
