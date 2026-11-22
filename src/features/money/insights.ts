/**
 * Rule-based money tips (no AI). Each rule looks at the student's own data and, when it fires, returns a tip
 * with i18n params (`money.tips.<kind>.title|body`), an estimated saving and an optional action that opens the
 * Ana Taleb feature that helps (free food, free rides, roommates, study partners) or a Money sheet.
 *
 * Spending comparisons use rolling 30-day windows, so tips do not depend on where today falls in the month.
 */
import {
  type Budget,
  type MoneyCategory,
  type RecurringItem,
  type SavingsGoal,
  type Transaction,
} from '@/data/schemas';
import { daysBetween, daysElapsed, daysInPeriod, type Period, DAY_MS } from './period';
import {
  budgetProgress,
  daysUntilBroke,
  goalProgress,
  nextIncomeDate,
  percentChange,
  recentDailySpend,
  upcomingBills,
} from './selectors';

export type InsightKind =
  | 'runs_out'
  | 'rent_due'
  | 'budget_over'
  | 'budget_near'
  | 'food_up'
  | 'transport_rides'
  | 'fuel_share'
  | 'small_purchases'
  | 'study_share'
  | 'goal_behind';

export type InsightAction =
  { type: 'link'; href: string } | { type: 'sheet'; sheet: 'budget' | 'goals' | 'parent' | 'addMoney' };

export interface Insight {
  /** Stable id (kind, plus the category or goal it is about). */
  id: string;
  kind: InsightKind;
  /** Higher = shown first. */
  score: number;
  /** Estimated saving in millimes, when it makes sense. */
  saving: number | null;
  params: Record<string, string | number>;
  action: InsightAction | null;
}

export interface InsightInput {
  now: Date;
  balance: number;
  transactions: readonly Pick<Transaction, 'type' | 'amount' | 'category' | 'date' | 'merchantName'>[];
  budget: Budget;
  /** The current budget month. */
  month: Period;
  goals: readonly SavingsGoal[];
  recurring: readonly RecurringItem[];
  incomeDay: number | null;
  /** Drivers get "offer seats" instead of "take a free ride". */
  hasCar?: boolean;
}

/** Thresholds, exported for tests and the decisions log. */
export const RULES = {
  foodUpRatio: 1.25,
  transportMinCount: 4,
  transportMinSpend: 10_000,
  budgetNear: 0.8,
  rentDueDays: 7,
  smallPurchaseMax: 3_000,
  smallPurchaseMinCount: 8,
  studyShareMinSpend: 15_000,
} as const;

const sumWhere = (
  txs: InsightInput['transactions'],
  from: number,
  to: number,
  where: (t: InsightInput['transactions'][number]) => boolean,
) => {
  let amount = 0;
  let count = 0;
  for (const t of txs) {
    const at = Date.parse(t.date);
    if (t.type === 'expense' && at >= from && at < to && where(t)) {
      amount += t.amount;
      count += 1;
    }
  }
  return { amount, count };
};

const round100 = (m: number) => Math.round(m / 100) * 100;

export function buildInsights(input: InsightInput, limit = 8): Insight[] {
  const { now, transactions: txs } = input;
  const nowMs = now.getTime();
  const last30 = nowMs - 30 * DAY_MS;
  const prev30 = nowMs - 60 * DAY_MS;
  const out: Insight[] = [];
  const cat = (c: MoneyCategory) => (t: { category: MoneyCategory }) => t.category === c;

  // Money runs out before the next income.
  const daily = recentDailySpend(txs, now);
  const lasts = daysUntilBroke(input.balance, daily);
  const income = nextIncomeDate(input.recurring, input.incomeDay, now);
  if (lasts !== null && income) {
    const toIncome = daysBetween(now, income);
    if (lasts < toIncome) {
      out.push({
        id: 'runs_out',
        kind: 'runs_out',
        score: 100,
        saving: round100(daily * toIncome - input.balance),
        params: { days: lasts, incomeDays: toIncome, daily: round100(input.balance / Math.max(1, toIncome)) },
        action: { type: 'sheet', sheet: 'parent' },
      });
    }
  }

  // Rent due soon: splitting it with a roommate halves it.
  const rent = upcomingBills(input.recurring, now, new Date(nowMs + RULES.rentDueDays * DAY_MS)).find(
    (b) => b.item.kind === 'rent',
  );
  if (rent) {
    const days = Math.max(0, daysBetween(now, rent.date));
    out.push({
      id: 'rent_due',
      kind: 'rent_due',
      score: 90 - days,
      saving: round100(rent.amount / 2),
      params: { days, amount: rent.amount, label: rent.item.label },
      action: { type: 'link', href: '/rent' },
    });
  }

  // A category close to or over its monthly limit.
  const progress = budgetProgress(input.budget, txs, input.month);
  const lived = Math.max(1, daysElapsed(input.month, now)) / daysInPeriod(input.month);
  for (const line of progress.categories) {
    if (line.ratio === null || line.ratio < RULES.budgetNear) continue;
    const projected = line.spent / lived;
    const over = line.ratio >= 1;
    out.push({
      id: `budget:${line.category}`,
      kind: over ? 'budget_over' : 'budget_near',
      score: over ? 85 : 75,
      saving: projected > line.limit ? round100(projected - line.limit) : null,
      params: {
        category: line.category,
        percent: Math.round(line.ratio * 100),
        left: Math.max(0, line.limit - line.spent),
      },
      action: { type: 'sheet', sheet: 'budget' },
    });
  }

  // Food spending up vs the previous 30 days → free food posts.
  const foodNow = sumWhere(txs, last30, nowMs, cat('food')).amount;
  const foodBefore = sumWhere(txs, prev30, last30, cat('food')).amount;
  if (foodBefore > 0 && foodNow > foodBefore * RULES.foodUpRatio) {
    out.push({
      id: 'food_up',
      kind: 'food_up',
      score: 70,
      saving: round100(foodNow - foodBefore),
      params: { percent: percentChange(foodNow, foodBefore) ?? 0, amount: foodNow },
      action: { type: 'link', href: '/home' },
    });
  }

  // Paid transport → free rides home (or, for drivers, share fuel by offering seats).
  const transport = sumWhere(txs, last30, nowMs, cat('transport'));
  if (transport.count >= RULES.transportMinCount && transport.amount >= RULES.transportMinSpend) {
    out.push(
      input.hasCar
        ? {
            id: 'fuel_share',
            kind: 'fuel_share',
            score: 60,
            saving: round100(transport.amount / 2),
            params: { count: transport.count, amount: transport.amount },
            action: { type: 'link', href: '/compose?type=ride' },
          }
        : {
            id: 'transport_rides',
            kind: 'transport_rides',
            score: 60,
            saving: round100(transport.amount / 2),
            params: { count: transport.count, amount: transport.amount },
            action: { type: 'link', href: '/home' },
          },
    );
  }

  // Coffee and snacks: small purchases that add up.
  const small = sumWhere(txs, last30, nowMs, (t) => t.amount <= RULES.smallPurchaseMax);
  if (small.count >= RULES.smallPurchaseMinCount) {
    out.push({
      id: 'small_purchases',
      kind: 'small_purchases',
      score: 55,
      saving: round100(small.amount / 2),
      params: { count: small.count, amount: small.amount },
      action: { type: 'link', href: '/home' },
    });
  }

  // Books and printing → study partners share costs.
  const study = sumWhere(txs, last30, nowMs, cat('study')).amount;
  if (study >= RULES.studyShareMinSpend) {
    out.push({
      id: 'study_share',
      kind: 'study_share',
      score: 40,
      saving: round100(study * 0.4),
      params: { amount: study },
      action: { type: 'link', href: '/study' },
    });
  }

  // Savings goals behind schedule.
  for (const g of input.goals) {
    const p = goalProgress(g, now);
    if (!p.behind || p.suggestedWeekly === null) continue;
    out.push({
      id: `goal:${g.id}`,
      kind: 'goal_behind',
      score: 50,
      saving: null,
      params: { name: g.name, weekly: p.suggestedWeekly, percent: Math.round(p.ratio * 100) },
      action: { type: 'sheet', sheet: 'goals' },
    });
  }

  return out.sort((a, b) => b.score - a.score || (b.saving ?? 0) - (a.saving ?? 0)).slice(0, limit);
}
