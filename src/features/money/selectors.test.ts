import { describe, expect, it } from 'vitest';
import { type MoneyCategory, type RecurringItem, type Transaction } from '@/data/schemas';
import { daysElapsed, daysInPeriod, daysLeft, nextPeriod, periodOf, previousPeriod } from './period';
import {
  averagePerDay,
  balanceOf,
  balanceSeries,
  biggestExpense,
  budgetProgress,
  daysUntilBroke,
  goalProgress,
  nextIncomeDate,
  percentChange,
  recentDailySpend,
  safeToSpendToday,
  spendByCategory,
  spendByDay,
  spendByMerchant,
  spendByWeek,
  totals,
  upcomingBills,
} from './selectors';

/** Local-time dates, like the phone. Wednesday 18 Nov 2026, 15:00. */
const NOW = new Date(2026, 10, 18, 15, 0);
const d = (month: number, day: number, hour = 12) => new Date(2026, month, day, hour).toISOString();

let n = 0;
const tx = (
  date: string,
  type: 'income' | 'expense',
  amount: number,
  category: MoneyCategory = 'food',
  merchantName: string | null = null,
): Transaction => ({
  id: `64b0000000000000000${String(++n).padStart(5, '0')}`,
  walletId: '64b000000000000000000001',
  type,
  amount,
  category,
  merchantId: null,
  merchantName,
  note: null,
  date,
  source: 'manual',
  parentId: null,
  idempotencyKey: `k${n}`,
  test: true,
  createdAt: date,
});

const item = (over: Partial<RecurringItem>): RecurringItem => ({
  id: '64b000000000000000000099',
  studentId: '64b000000000000000000002',
  kind: 'rent',
  label: 'Foyer',
  amount: 45_000,
  category: 'rent_bills',
  cadence: 'monthly',
  nextDate: d(10, 25, 10),
  parentId: null,
  active: true,
  ...over,
});

// Week of Mon 16 – Sun 22 Nov, previous week 9 – 15 Nov, November budget month.
const TXS: Transaction[] = [
  tx(d(9, 20), 'income', 200_000, 'other'),
  tx(d(10, 2), 'income', 100_000, 'other'),
  tx(d(10, 10), 'expense', 6_000, 'food', 'RU Sahloul'),
  tx(d(10, 12), 'expense', 11_000, 'transport', 'Louage'),
  tx(d(10, 16, 9), 'expense', 2_000, 'food', 'Café El Wafa'),
  tx(d(10, 16, 13), 'expense', 8_000, 'food', 'RU Sahloul'),
  tx(d(10, 17), 'expense', 20_000, 'study', 'Librairie'),
  tx(d(10, 18, 10), 'expense', 1_500, 'food', 'Café El Wafa'),
  tx(d(10, 18, 11), 'income', 40_000, 'other'),
];

describe('periods', () => {
  it('builds Monday weeks and moves to the previous / next week', () => {
    const w = periodOf('week', NOW);
    expect(w.start).toEqual(new Date(2026, 10, 16));
    expect(w.end).toEqual(new Date(2026, 10, 23));
    expect(previousPeriod(w).start).toEqual(new Date(2026, 10, 9));
    expect(nextPeriod(w).start).toEqual(new Date(2026, 10, 23));
    expect(periodOf('week', NOW, -2).start).toEqual(new Date(2026, 10, 2));
  });

  it('builds months from the reset day', () => {
    expect(periodOf('month', NOW).start).toEqual(new Date(2026, 10, 1));
    expect(daysInPeriod(periodOf('month', NOW))).toBe(30);
    const fromThe5th = periodOf('month', NOW, 0, 5);
    expect(fromThe5th.start).toEqual(new Date(2026, 10, 5));
    expect(fromThe5th.end).toEqual(new Date(2026, 11, 5));
    // Before the reset day, the budget month started last month.
    expect(periodOf('month', new Date(2026, 10, 3), 0, 5).start).toEqual(new Date(2026, 9, 5));
    expect(periodOf('month', NOW, -1).start).toEqual(new Date(2026, 9, 1));
    expect(periodOf('month', new Date(2026, 0, 10), -1).start).toEqual(new Date(2025, 11, 1));
  });

  it('counts days left (today included) and days lived', () => {
    const w = periodOf('week', NOW);
    expect(daysLeft(w, NOW)).toBe(5);
    expect(daysElapsed(w, NOW)).toBe(3);
    expect(daysLeft(previousPeriod(w), NOW)).toBe(0);
    expect(daysElapsed(nextPeriod(w), NOW)).toBe(0);
  });
});

describe('totals and comparisons', () => {
  const week = periodOf('week', NOW);
  const prev = previousPeriod(week);

  it('sums income, expenses and net for a period', () => {
    expect(totals(TXS, week)).toEqual({ income: 40_000, expense: 31_500, net: 8_500 });
    expect(totals(TXS, prev)).toEqual({ income: 0, expense: 17_000, net: -17_000 });
  });

  it('computes the % change vs the previous period', () => {
    expect(percentChange(31_500, 17_000)).toBe(85);
    expect(percentChange(5_000, 10_000)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(1_000, 0)).toBeNull();
  });

  it('keeps the balance equal to the sum of the transactions', () => {
    expect(balanceOf(TXS)).toBe(200_000 + 100_000 + 40_000 - 6_000 - 11_000 - 2_000 - 8_000 - 20_000 - 1_500);
  });
});

describe('spending breakdowns', () => {
  const week = periodOf('week', NOW);

  it('spends by day with zero days included', () => {
    const days = spendByDay(TXS, week);
    expect(days).toHaveLength(7);
    expect(days.map((x) => x.amount)).toEqual([10_000, 20_000, 1_500, 0, 0, 0, 0]);
  });

  it('spends by week slices for a month', () => {
    const weeks = spendByWeek(TXS, periodOf('month', NOW));
    expect(weeks).toHaveLength(5);
    expect(weeks.reduce((a, w) => a + w.amount, 0)).toBe(48_500);
    expect(weeks[1]!.amount).toBe(17_000); // 8-14 Nov: lunch on the 10th + louage on the 12th
  });

  it('spends by category with shares, biggest first', () => {
    const cats = spendByCategory(TXS, week);
    expect(cats.map((c) => c.category)).toEqual(['study', 'food']);
    expect(cats[0]!.share).toBeCloseTo(20_000 / 31_500);
  });

  it('ranks merchants and finds the biggest expense', () => {
    const top = spendByMerchant(TXS, periodOf('month', NOW));
    expect(top[0]).toEqual({ name: 'Librairie', amount: 20_000, count: 1 });
    expect(top.find((m) => m.name === 'RU Sahloul')).toEqual({
      name: 'RU Sahloul',
      amount: 14_000,
      count: 2,
    });
    expect(biggestExpense(TXS, week)?.amount).toBe(20_000);
    expect(biggestExpense([], week)).toBeNull();
  });

  it('averages per lived day', () => {
    expect(averagePerDay(TXS, week, NOW)).toBe(10_500);
    expect(averagePerDay(TXS, previousPeriod(week), NOW)).toBe(Math.round(17_000 / 7));
  });

  it('draws the balance at the end of each day, up to today', () => {
    const series = balanceSeries(TXS, periodOf('week', NOW), NOW);
    expect(series).toHaveLength(3);
    const startBalance = 300_000 - 17_000;
    expect(series[0]!.balance).toBe(startBalance - 10_000);
    expect(series.at(-1)!.balance).toBe(balanceOf(TXS));
  });
});

describe('budgets', () => {
  it('reports spending against the total and each category limit', () => {
    const p = budgetProgress(
      {
        monthlyTotal: 100_000,
        limits: [
          { category: 'food', limit: 20_000 },
          { category: 'leisure', limit: 30_000 },
        ],
      },
      TXS,
      periodOf('month', NOW),
    );
    expect(p.total).toEqual({ spent: 48_500, limit: 100_000, ratio: 0.485 });
    expect(p.categories[0]).toEqual({ category: 'food', spent: 17_500, limit: 20_000, ratio: 0.875 });
    expect(p.categories[1]!.ratio).toBe(0);
  });

  it('has no ratio when no total is set', () => {
    expect(
      budgetProgress({ monthlyTotal: 0, limits: [] }, TXS, periodOf('month', NOW)).total.ratio,
    ).toBeNull();
  });
});

describe('forecast and safe to spend', () => {
  it('averages recent daily spending over the window (or since the first transaction)', () => {
    const spentLast30 = 6_000 + 11_000 + 2_000 + 8_000 + 20_000 + 1_500;
    expect(recentDailySpend(TXS, NOW)).toBe(Math.round(spentLast30 / 30));
    const young = [tx(d(10, 16), 'income', 50_000, 'other'), tx(d(10, 17), 'expense', 9_000)];
    expect(recentDailySpend(young, NOW)).toBe(Math.round(9_000 / 3));
    expect(recentDailySpend([], NOW)).toBe(0);
  });

  it('says how many days the money lasts', () => {
    expect(daysUntilBroke(10_000, 3_000)).toBe(3);
    expect(daysUntilBroke(10_000, 0)).toBeNull();
    expect(daysUntilBroke(0, 3_000)).toBe(0);
  });

  it('lists upcoming bills and skips allowances', () => {
    const bills = upcomingBills(
      [
        item({}),
        item({ id: 'x', kind: 'allowance', amount: 60_000, category: 'other' }),
        item({ id: 'y', kind: 'subscription', cadence: 'weekly', nextDate: d(10, 19, 8), amount: 3_000 }),
      ],
      NOW,
      new Date(2026, 11, 1),
    );
    expect(bills.map((b) => [b.item.kind, b.date.getDate()])).toEqual([
      ['subscription', 19],
      ['rent', 25],
      ['subscription', 26],
    ]);
  });

  it('finds the next income from allowances or the income day', () => {
    expect(nextIncomeDate([item({ kind: 'allowance', nextDate: d(10, 23, 9) })], null, NOW)?.getDate()).toBe(
      23,
    );
    expect(nextIncomeDate([], 5, NOW)).toEqual(new Date(2026, 11, 5, 9));
    expect(nextIncomeDate([], 20, NOW)).toEqual(new Date(2026, 10, 20, 9));
    expect(nextIncomeDate([], null, NOW)).toBeNull();
  });

  it('computes safe to spend today and never goes below zero', () => {
    expect(safeToSpendToday({ balance: 100_000, upcomingBills: 45_000, setAside: 15_000, daysLeft: 8 })).toBe(
      5_000,
    );
    expect(safeToSpendToday({ balance: 10_000, upcomingBills: 45_000, setAside: 0, daysLeft: 8 })).toBe(0);
    expect(safeToSpendToday({ balance: 9_000, upcomingBills: 0, setAside: 0, daysLeft: 0 })).toBe(9_000);
  });
});

describe('savings goals', () => {
  const goal = { target: 400_000, saved: 60_000, createdAt: d(8, 19), deadline: d(2, 18) };

  it('suggests a weekly amount and flags a goal behind schedule', () => {
    const p = goalProgress({ ...goal, deadline: new Date(2027, 2, 18).toISOString() }, NOW);
    expect(p.remaining).toBe(340_000);
    expect(p.weeksLeft).toBe(18);
    expect(p.suggestedWeekly).toBe(Math.ceil(340_000 / 18 / 100) * 100);
    expect(p.behind).toBe(true);
  });

  it('is on track when the savings follow the line, and done when reached', () => {
    const start = new Date(2026, 10, 1).toISOString();
    const end = new Date(2026, 11, 1).toISOString();
    expect(goalProgress({ target: 30_000, saved: 17_000, createdAt: start, deadline: end }, NOW).behind).toBe(
      false,
    );
    const done = goalProgress({ target: 30_000, saved: 30_000, createdAt: start, deadline: end }, NOW);
    expect(done).toMatchObject({ ratio: 1, remaining: 0, suggestedWeekly: null, behind: false });
  });
});
