import { describe, expect, it } from 'vitest';
import { type MoneyCategory, type RecurringItem, type SavingsGoal, type Transaction } from '@/data/schemas';
import { buildInsights, type InsightInput, RULES } from './insights';
import { periodOf } from './period';

const NOW = new Date(2026, 10, 18, 15, 0);
const daysAgo = (n: number, hour = 12) =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n, hour).toISOString();

const tx = (ago: number, amount: number, category: MoneyCategory, type: 'income' | 'expense' = 'expense') =>
  ({ type, amount, category, date: daysAgo(ago), merchantName: null }) satisfies Pick<
    Transaction,
    'type' | 'amount' | 'category' | 'date' | 'merchantName'
  >;

const base = (over: Partial<InsightInput> = {}): InsightInput => ({
  now: NOW,
  balance: 500_000,
  transactions: [tx(59, 600_000, 'other', 'income')],
  budget: { monthlyTotal: 0, limits: [] },
  month: periodOf('month', NOW),
  goals: [],
  recurring: [],
  incomeDay: null,
  ...over,
});

const kinds = (input: InsightInput) => buildInsights(input, 20).map((i) => i.kind);

describe('insights engine', () => {
  it('stays quiet when nothing stands out', () => {
    expect(buildInsights(base())).toEqual([]);
  });

  it('flags food spending up more than 25 % and links to free food', () => {
    const txs = [
      ...base().transactions,
      tx(45, 40_000, 'food'),
      tx(40, 40_000, 'food'), // 80 DT before
      tx(10, 60_000, 'food'),
      tx(5, 50_000, 'food'), // 110 DT now: +38 %
    ];
    const tip = buildInsights(base({ transactions: txs })).find((i) => i.kind === 'food_up')!;
    expect(tip.params.percent).toBe(38);
    expect(tip.saving).toBe(30_000);
    expect(tip.action).toEqual({ type: 'link', href: '/home' });
    // +25 % exactly is not enough.
    const flat = [...base().transactions, tx(45, 80_000, 'food'), tx(5, 100_000, 'food')];
    expect(kinds(base({ transactions: flat }))).not.toContain('food_up');
  });

  it('suggests free rides after several paid trips, and seat offers for drivers', () => {
    const trips = Array.from({ length: RULES.transportMinCount }, (_, i) =>
      tx(3 + i * 5, 11_000, 'transport'),
    );
    const input = base({ transactions: [...base().transactions, ...trips] });
    const tip = buildInsights(input).find((i) => i.kind === 'transport_rides')!;
    expect(tip.params).toEqual({ count: 4, amount: 44_000 });
    expect(tip.saving).toBe(22_000);
    expect(kinds({ ...input, hasCar: true })).toContain('fuel_share');
    expect(kinds({ ...input, transactions: [...base().transactions, ...trips.slice(1)] })).not.toContain(
      'transport_rides',
    );
  });

  it('reminds that rent is due soon and points to roommates', () => {
    const rent: RecurringItem = {
      id: '64b000000000000000000001',
      studentId: '64b000000000000000000002',
      kind: 'rent',
      label: 'Foyer',
      amount: 45_000,
      category: 'rent_bills',
      cadence: 'monthly',
      nextDate: new Date(2026, 10, 21, 10).toISOString(),
      parentId: null,
      active: true,
    };
    const tip = buildInsights(base({ recurring: [rent] }))[0]!;
    expect(tip).toMatchObject({ kind: 'rent_due', saving: 22_500, action: { type: 'link', href: '/rent' } });
    expect(tip.params.days).toBe(3);
    const later = { ...rent, nextDate: new Date(2026, 11, 10).toISOString() };
    expect(kinds(base({ recurring: [later] }))).not.toContain('rent_due');
  });

  it('warns when a category passes 80 % of its budget, and more strongly over 100 %', () => {
    const budget = { monthlyTotal: 0, limits: [{ category: 'leisure' as const, limit: 50_000 }] };
    const near = base({ budget, transactions: [...base().transactions, tx(2, 42_000, 'leisure')] });
    const tip = buildInsights(near).find((i) => i.id === 'budget:leisure')!;
    expect(tip.kind).toBe('budget_near');
    expect(tip.params).toMatchObject({ category: 'leisure', percent: 84, left: 8_000 });
    // 42 DT in 18 of 30 days projects to 70 DT: 20 DT over the limit.
    expect(tip.saving).toBe(20_000);
    const over = base({ budget, transactions: [...base().transactions, tx(2, 55_000, 'leisure')] });
    expect(kinds(over)).toContain('budget_over');
  });

  it('ranks "money runs out before the next allowance" first', () => {
    // 3 DT every day of the last 30 (today included).
    const txs = [
      tx(40, 100_000, 'other', 'income'),
      ...Array.from({ length: 30 }, (_, i) => tx(i, 3_000, 'food')),
    ];
    const input = base({ balance: 9_000, transactions: txs, incomeDay: 5 });
    const [first] = buildInsights(input);
    expect(first!.kind).toBe('runs_out');
    expect(first!.params).toMatchObject({ days: 3, incomeDays: 17 });
    expect(first!.saving).toBe(3_000 * 17 - 9_000);
    expect(first!.action).toEqual({ type: 'sheet', sheet: 'parent' });
    // With enough money, no warning.
    expect(kinds({ ...input, balance: 200_000 })).not.toContain('runs_out');
  });

  it('notices small purchases that add up', () => {
    const coffees = Array.from({ length: RULES.smallPurchaseMinCount }, (_, i) => tx(i + 1, 1_500, 'food'));
    const tip = buildInsights(base({ transactions: [...base().transactions, ...coffees] })).find(
      (i) => i.kind === 'small_purchases',
    )!;
    expect(tip.params).toEqual({ count: 8, amount: 12_000 });
    expect(tip.saving).toBe(6_000);
  });

  it('suggests study partners when books and printing add up', () => {
    const tip = buildInsights(base({ transactions: [...base().transactions, tx(4, 20_000, 'study')] }))[0]!;
    expect(tip).toMatchObject({
      kind: 'study_share',
      saving: 8_000,
      action: { type: 'link', href: '/study' },
    });
  });

  it('flags a savings goal behind schedule with a weekly amount', () => {
    const goal: SavingsGoal = {
      id: '64b000000000000000000005',
      studentId: '64b000000000000000000002',
      name: 'Djerba',
      target: 400_000,
      saved: 20_000,
      deadline: new Date(2027, 1, 18).toISOString(),
      createdAt: new Date(2026, 8, 18).toISOString(),
    };
    const tip = buildInsights(base({ goals: [goal] }))[0]!;
    expect(tip).toMatchObject({
      kind: 'goal_behind',
      id: `goal:${goal.id}`,
      action: { type: 'sheet', sheet: 'goals' },
    });
    expect(tip.params.weekly).toBeGreaterThan(0);
    expect(kinds(base({ goals: [{ ...goal, saved: 200_000 }] }))).not.toContain('goal_behind');
  });

  it('sorts by importance and keeps the list short', () => {
    const txs = [
      tx(40, 300_000, 'other', 'income'),
      ...Array.from({ length: 12 }, (_, i) => tx(i + 1, 1_000, 'food')),
      ...Array.from({ length: 5 }, (_, i) => tx(i * 4 + 1, 11_000, 'transport')),
      tx(3, 20_000, 'study'),
    ];
    const tips = buildInsights(base({ transactions: txs }), 2);
    expect(tips.map((t) => t.kind)).toEqual(['transport_rides', 'small_purchases']);
  });
});
