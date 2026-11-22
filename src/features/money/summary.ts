/**
 * One student's money data, and the numbers the Money screen and the AI assistant derive from it.
 * Loading goes through the repositories; everything after that is pure.
 */
import { type Repositories } from '@/data/repositories/types';
import { type RecurringItem, type SavingsGoal, type Transaction, type Wallet } from '@/data/schemas';
import { buildInsights, type Insight } from './insights';
import { daysLeft, periodOf, type Period } from './period';
import {
  budgetProgress,
  type BudgetProgress,
  daysUntilBroke,
  recentDailySpend,
  safeToSpendToday,
  savingsSetAside,
  spendByCategory,
  totals,
  upcomingBills,
  type UpcomingBill,
} from './selectors';

export interface MoneySnapshot {
  wallet: Wallet;
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringItem[];
}

/** null when the student has no wallet yet (new-student setup). */
export async function loadMoney(repos: Repositories, studentId: string): Promise<MoneySnapshot | null> {
  const wallet = await repos.wallet.getForStudent(studentId);
  if (!wallet) return null;
  const [transactions, goals, recurring] = await Promise.all([
    repos.wallet.allTransactions(studentId),
    repos.wallet.listGoals(studentId),
    repos.wallet.listRecurring(studentId),
  ]);
  return { wallet, transactions, goals, recurring };
}

export interface MoneySummary {
  balance: number;
  isLow: boolean;
  /** The current budget month. */
  month: Period;
  daysLeftInMonth: number;
  safeToSpendToday: number;
  /** null when nothing has been spent recently. */
  lastsDays: number | null;
  dailySpend: number;
  setAside: number;
  bills: UpcomingBill[];
  billsTotal: number;
  budget: BudgetProgress;
  insights: Insight[];
}

export function summarize(s: MoneySnapshot, now: Date, opts: { hasCar?: boolean } = {}): MoneySummary {
  const { wallet, transactions } = s;
  const month = periodOf('month', now, 0, wallet.resetDay);
  const bills = upcomingBills(s.recurring, now, month.end);
  const billsTotal = bills.reduce((acc, b) => acc + b.amount, 0);
  const setAside = savingsSetAside(s.goals);
  const left = daysLeft(month, now);
  const dailySpend = recentDailySpend(transactions, now);
  return {
    balance: wallet.balance,
    isLow: wallet.balance < wallet.lowBalanceThreshold,
    month,
    daysLeftInMonth: left,
    safeToSpendToday: safeToSpendToday({
      balance: wallet.balance,
      upcomingBills: billsTotal,
      setAside,
      daysLeft: left,
    }),
    lastsDays: daysUntilBroke(wallet.balance, dailySpend),
    dailySpend,
    setAside,
    bills,
    billsTotal,
    budget: budgetProgress(wallet.budget, transactions, month),
    insights: buildInsights({
      now,
      balance: wallet.balance,
      transactions,
      budget: wallet.budget,
      month,
      goals: s.goals,
      recurring: s.recurring,
      incomeDay: wallet.incomeDay,
      hasCar: opts.hasCar,
    }),
  };
}

/** Small, anonymous budget facts for the AI assistant (docs/AI_CONTRACT.md: money in millimes). */
export function budgetFacts(s: MoneySnapshot, now: Date): Record<string, string | number | boolean> {
  const sum = summarize(s, now);
  const t = totals(s.transactions, sum.month);
  const top = spendByCategory(s.transactions, sum.month)[0];
  return {
    balance: sum.balance,
    spentThisMonth: t.expense,
    incomeThisMonth: t.income,
    monthlyBudget: s.wallet.budget.monthlyTotal,
    safeToSpendToday: sum.safeToSpendToday,
    lastsDays: sum.lastsDays ?? -1,
    upcomingBills: sum.billsTotal,
    savings: sum.setAside,
    topCategory: top?.category ?? '',
    tips: sum.insights.map((i) => i.kind).join(','),
  };
}
