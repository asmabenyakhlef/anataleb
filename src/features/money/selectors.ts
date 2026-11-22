/**
 * Pure "My Money" selectors. Inputs are plain records, outputs plain numbers (millimes) and arrays, so every
 * screen number can be unit-tested and a backend could compute the same thing.
 */
import {
  type Budget,
  isIncomeItem,
  type MoneyCategory,
  type RecurringItem,
  type SavingsGoal,
  type Transaction,
} from '@/data/schemas';
import {
  addDays,
  daysBetween,
  daysElapsed,
  daysInPeriod,
  inPeriod,
  type Period,
  startOfDay,
  DAY_MS,
} from './period';

type Tx = Pick<Transaction, 'type' | 'amount' | 'category' | 'date' | 'merchantName'> & { id?: string };

export const signed = (t: Pick<Transaction, 'type' | 'amount'>) =>
  t.type === 'income' ? t.amount : -t.amount;
const isExpense = (t: Tx) => t.type === 'expense';

/** The balance is always the sum of the transactions. */
export const balanceOf = (txs: readonly Tx[]) => txs.reduce((acc, t) => acc + signed(t), 0);

export const inRange = <T extends Tx>(txs: readonly T[], p: Period) => txs.filter((t) => inPeriod(t.date, p));

export interface Totals {
  income: number;
  expense: number;
  net: number;
}

export function totals(txs: readonly Tx[], p: Period): Totals {
  let income = 0;
  let expense = 0;
  for (const t of inRange(txs, p)) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense };
}

/** Rounded % change; null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

export interface DayAmount {
  date: Date;
  amount: number;
}

/** Spending for each day of the period (zeros included), in order. */
export function spendByDay(txs: readonly Tx[], p: Period): DayAmount[] {
  const days = daysInPeriod(p);
  const out: DayAmount[] = Array.from({ length: days }, (_, i) => ({ date: addDays(p.start, i), amount: 0 }));
  for (const t of inRange(txs, p)) {
    if (!isExpense(t)) continue;
    const i = daysBetween(p.start, new Date(t.date));
    if (out[i]) out[i].amount += t.amount;
  }
  return out;
}

export interface WeekAmount {
  start: Date;
  end: Date;
  amount: number;
}

/** Spending per 7-day slice from the period start (the last slice can be shorter). For month bars. */
export function spendByWeek(txs: readonly Tx[], p: Period): WeekAmount[] {
  const daily = spendByDay(txs, p);
  const out: WeekAmount[] = [];
  for (let i = 0; i < daily.length; i += 7) {
    const slice = daily.slice(i, i + 7);
    out.push({
      start: slice[0]!.date,
      end: addDays(slice.at(-1)!.date, 1),
      amount: slice.reduce((acc, d) => acc + d.amount, 0),
    });
  }
  return out;
}

export interface CategoryAmount {
  category: MoneyCategory;
  amount: number;
  /** 0..1 of the period's spending. */
  share: number;
}

export function spendByCategory(txs: readonly Tx[], p: Period): CategoryAmount[] {
  const map = new Map<MoneyCategory, number>();
  let total = 0;
  for (const t of inRange(txs, p)) {
    if (!isExpense(t)) continue;
    map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
    total += t.amount;
  }
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MerchantAmount {
  name: string;
  amount: number;
  count: number;
}

export function spendByMerchant(txs: readonly Tx[], p: Period, limit = 5): MerchantAmount[] {
  const map = new Map<string, MerchantAmount>();
  for (const t of inRange(txs, p)) {
    if (!isExpense(t) || !t.merchantName) continue;
    const m = map.get(t.merchantName) ?? { name: t.merchantName, amount: 0, count: 0 };
    m.amount += t.amount;
    m.count += 1;
    map.set(t.merchantName, m);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount || b.count - a.count).slice(0, limit);
}

/** Spending divided by the days lived in the period (so a current week is not diluted by future days). */
export function averagePerDay(txs: readonly Tx[], p: Period, now: Date): number {
  const days = daysElapsed(p, now);
  return days ? Math.round(totals(txs, p).expense / days) : 0;
}

export function biggestExpense<T extends Tx>(txs: readonly T[], p: Period): T | null {
  let best: T | null = null;
  for (const t of inRange(txs, p)) if (isExpense(t) && (!best || t.amount > best.amount)) best = t;
  return best;
}

export interface BalancePoint {
  date: Date;
  balance: number;
}

/** Balance at the end of each day of the period, up to today for the current period. */
export function balanceSeries(txs: readonly Tx[], p: Period, now: Date): BalancePoint[] {
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
  const days = Math.min(daysInPeriod(p), daysElapsed(p, now));
  const out: BalancePoint[] = [];
  let i = 0;
  let balance = 0;
  for (let d = 0; d < days; d++) {
    const dayEnd = addDays(p.start, d + 1).getTime();
    while (i < sorted.length && Date.parse(sorted[i]!.date) < dayEnd) balance += signed(sorted[i++]!);
    out.push({ date: addDays(p.start, d), balance });
  }
  return out;
}

export interface BudgetLine {
  spent: number;
  limit: number;
  /** spent / limit; null when no limit is set. */
  ratio: number | null;
}

export interface BudgetProgress {
  total: BudgetLine;
  categories: (BudgetLine & { category: MoneyCategory })[];
}

/** Spending against the monthly budget for the given (month) period. */
export function budgetProgress(budget: Budget, txs: readonly Tx[], month: Period): BudgetProgress {
  const byCat = new Map(spendByCategory(txs, month).map((c) => [c.category, c.amount]));
  const spent = totals(txs, month).expense;
  const line = (s: number, limit: number): BudgetLine => ({
    spent: s,
    limit,
    ratio: limit > 0 ? s / limit : null,
  });
  return {
    total: line(spent, budget.monthlyTotal),
    categories: budget.limits.map((l) => ({
      category: l.category,
      ...line(byCat.get(l.category) ?? 0, l.limit),
    })),
  };
}

/**
 * Average daily spending over the last `windowDays` (or since the first transaction, if the wallet is newer),
 * used to forecast how long the money lasts.
 */
export function recentDailySpend(txs: readonly Tx[], now: Date, windowDays = 30): number {
  if (!txs.length) return 0;
  const since = now.getTime() - windowDays * DAY_MS;
  const first = Math.min(...txs.map((t) => Date.parse(t.date)));
  const days = Math.max(
    1,
    Math.min(windowDays, Math.ceil((now.getTime() - Math.max(first, since)) / DAY_MS)),
  );
  const spent = txs
    .filter((t) => isExpense(t) && Date.parse(t.date) >= since && Date.parse(t.date) <= now.getTime())
    .reduce((acc, t) => acc + t.amount, 0);
  return Math.round(spent / days);
}

/** Whole days the balance lasts at the given daily spending; null when nothing is being spent. */
export function daysUntilBroke(balance: number, dailySpend: number): number | null {
  if (dailySpend <= 0) return null;
  return Math.max(0, Math.floor(balance / dailySpend));
}

/** Due dates of a recurring item in [from, until). */
export function occurrences(
  item: Pick<RecurringItem, 'nextDate' | 'cadence'>,
  from: Date,
  until: Date,
): Date[] {
  const out: Date[] = [];
  let d = new Date(item.nextDate);
  for (let guard = 0; d < until && guard < 400; guard++) {
    if (d >= from) out.push(d);
    d =
      item.cadence === 'weekly'
        ? addDays(d, 7)
        : new Date(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes());
  }
  return out;
}

export interface UpcomingBill {
  item: RecurringItem;
  date: Date;
  amount: number;
}

/** Rent and subscriptions due from today until `until`, soonest first. */
export function upcomingBills(items: readonly RecurringItem[], now: Date, until: Date): UpcomingBill[] {
  return items
    .filter((i) => i.active && !isIncomeItem(i))
    .flatMap((item) =>
      occurrences(item, startOfDay(now), until).map((date) => ({ item, date, amount: item.amount })),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Next expected income: the next allowance, or the wallet's income day. */
export function nextIncomeDate(
  items: readonly RecurringItem[],
  incomeDay: number | null,
  now: Date,
): Date | null {
  const allowances = items
    .filter((i) => i.active && isIncomeItem(i))
    .map((i) => occurrences(i, now, addDays(now, 62))[0])
    .filter((d): d is Date => Boolean(d));
  if (incomeDay) {
    const d = new Date(now.getFullYear(), now.getMonth(), incomeDay, 9);
    allowances.push(d > now ? d : new Date(now.getFullYear(), now.getMonth() + 1, incomeDay, 9));
  }
  return allowances.sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
}

/** Money put aside in savings goals (goals are envelopes inside the balance). */
export const savingsSetAside = (goals: readonly Pick<SavingsGoal, 'saved'>[]) =>
  goals.reduce((acc, g) => acc + g.saved, 0);

/** (balance - upcoming bills - savings set aside) / days left, never below zero. */
export function safeToSpendToday(input: {
  balance: number;
  upcomingBills: number;
  setAside: number;
  daysLeft: number;
}): number {
  const free = input.balance - input.upcomingBills - input.setAside;
  return Math.max(0, Math.floor(free / Math.max(1, input.daysLeft)));
}

export interface GoalProgress {
  ratio: number;
  remaining: number;
  /** null without a deadline or once it has passed. */
  weeksLeft: number | null;
  suggestedWeekly: number | null;
  /** Where the savings should be today on a straight line from creation to deadline. */
  expected: number | null;
  behind: boolean;
}

export function goalProgress(
  goal: Pick<SavingsGoal, 'target' | 'saved' | 'deadline' | 'createdAt'>,
  now: Date,
): GoalProgress {
  const remaining = Math.max(0, goal.target - goal.saved);
  const ratio = Math.min(1, goal.saved / goal.target);
  if (!goal.deadline || remaining === 0) {
    return { ratio, remaining, weeksLeft: null, suggestedWeekly: null, expected: null, behind: false };
  }
  const end = Date.parse(goal.deadline);
  const start = Date.parse(goal.createdAt);
  if (end <= now.getTime()) {
    return { ratio, remaining, weeksLeft: null, suggestedWeekly: null, expected: goal.target, behind: true };
  }
  const weeksLeft = Math.max(1, Math.ceil((end - now.getTime()) / (7 * DAY_MS)));
  const elapsed = Math.min(1, Math.max(0, (now.getTime() - start) / Math.max(1, end - start)));
  const expected = Math.round(goal.target * elapsed);
  return {
    ratio,
    remaining,
    weeksLeft,
    suggestedWeekly: Math.ceil(remaining / weeksLeft / 100) * 100,
    expected,
    behind: goal.saved < expected * 0.9,
  };
}
