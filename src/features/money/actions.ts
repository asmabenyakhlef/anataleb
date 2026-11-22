/**
 * "My Money" operations that combine several repository calls: budget and low-balance notifications after an
 * expense, allowances that arrive by themselves, paying a bill, and the new-student setup.
 */
import { type Repositories, type NewTransaction } from '@/data/repositories/types';
import { type MoneyCategory, type RecurringItem, type Transaction, type Wallet } from '@/data/schemas';
import { periodOf } from './period';
import { balanceOf, budgetProgress, type BudgetProgress, occurrences } from './selectors';

/** Budget alerts are sent when spending crosses these shares of a limit. */
export const BUDGET_THRESHOLDS = [0.8, 1] as const;

export interface BudgetAlert {
  category: MoneyCategory | 'total';
  percent: 80 | 100;
}

/** Thresholds crossed between two budget states (only the highest one per line). */
export function crossedThresholds(before: BudgetProgress, after: BudgetProgress): BudgetAlert[] {
  const lines = [
    { category: 'total' as const, b: before.total.ratio, a: after.total.ratio },
    ...after.categories.map((c) => ({
      category: c.category,
      b: before.categories.find((x) => x.category === c.category)?.ratio ?? 0,
      a: c.ratio,
    })),
  ];
  const out: BudgetAlert[] = [];
  for (const { category, b, a } of lines) {
    if (a === null) continue;
    const crossed = BUDGET_THRESHOLDS.filter((th) => (b ?? 0) < th && a >= th);
    const top = crossed.at(-1);
    if (top !== undefined) out.push({ category, percent: top === 1 ? 100 : 80 });
  }
  return out;
}

/**
 * Adds an expense, then sends in-app notifications when it crosses 80 % / 100 % of a budget line or takes the
 * balance below the low-balance threshold. Fails with `insufficient_funds` instead of going negative.
 */
export async function recordExpense(
  repos: Repositories,
  studentId: string,
  input: Omit<NewTransaction, 'type'>,
  now: Date = new Date(),
): Promise<{ transaction: Transaction; alerts: BudgetAlert[] }> {
  const wallet = await repos.wallet.getForStudent(studentId);
  if (!wallet) throw new Error('wallet_not_found');
  const before = await repos.wallet.allTransactions(studentId);
  const transaction = await repos.wallet.addTransaction(studentId, { ...input, type: 'expense' });
  // A retried payment token returns the first transaction: nothing new to notify.
  if (before.some((t) => t.id === transaction.id)) return { transaction, alerts: [] };
  const after = [transaction, ...before];
  const month = periodOf('month', now, 0, wallet.resetDay);
  const alerts = crossedThresholds(
    budgetProgress(wallet.budget, before, month),
    budgetProgress(wallet.budget, after, month),
  );
  for (const a of alerts) {
    await repos.notifications.create({
      studentId,
      kind: 'budget_alert',
      params: { category: a.category, percent: a.percent },
      link: '/money',
    });
  }
  const oldBalance = balanceOf(before);
  const newBalance = balanceOf(after);
  if (oldBalance >= wallet.lowBalanceThreshold && newBalance < wallet.lowBalanceThreshold) {
    await repos.notifications.create({
      studentId,
      kind: 'wallet_low',
      params: { amount: newBalance },
      link: '/money',
    });
  }
  return { transaction, alerts };
}

/** The due date after `date` for this cadence. */
export function nextDue(item: Pick<RecurringItem, 'cadence'>, date: Date): Date {
  return item.cadence === 'weekly'
    ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7, date.getHours(), date.getMinutes())
    : new Date(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes());
}

/**
 * Allowances whose date has passed are added as income (parent or allowance), and their next date moves
 * forward. Bills are not paid automatically: they stay in "Upcoming bills" until marked paid.
 * Returns the number of incomes added.
 */
export async function applyDueAllowances(repos: Repositories, studentId: string, now: Date = new Date()) {
  const items = await repos.wallet.listRecurring(studentId);
  let added = 0;
  for (const item of items) {
    if (!item.active || item.kind !== 'allowance') continue;
    const due = occurrences(item, new Date(0), now);
    if (!due.length) continue;
    for (const d of due) {
      await repos.wallet.addTransaction(studentId, {
        type: 'income',
        amount: item.amount,
        category: 'other',
        source: item.parentId ? 'parent' : 'allowance',
        parentId: item.parentId,
        merchantName: item.label,
        date: d.toISOString(),
        idempotencyKey: `recurring-${item.id}-${d.toISOString()}`,
      });
      added += 1;
    }
    await repos.wallet.saveRecurring(studentId, {
      ...item,
      nextDate: nextDue(item, due.at(-1)!).toISOString(),
    });
  }
  return added;
}

/** Marks the next occurrence of a bill as paid: an expense now, and the due date moves forward. */
export async function payBill(
  repos: Repositories,
  studentId: string,
  item: RecurringItem,
  now: Date = new Date(),
) {
  const result = await recordExpense(
    repos,
    studentId,
    {
      amount: item.amount,
      category: item.category,
      merchantName: item.label,
      source: 'manual',
      idempotencyKey: `bill-${item.id}-${item.nextDate}`,
    },
    now,
  );
  await repos.wallet.saveRecurring(studentId, {
    ...item,
    nextDate: nextDue(item, new Date(item.nextDate)).toISOString(),
  });
  return result;
}

export interface SetupInput {
  monthlyBudget: number;
  incomeDay: number | null;
  goal?: { name: string; target: number; deadline: string | null } | null;
}

/** New-student setup: creates the wallet with a budget and income day, and optionally a first goal. */
export async function completeSetup(
  repos: Repositories,
  studentId: string,
  input: SetupInput,
): Promise<Wallet> {
  await repos.wallet.createWallet(studentId);
  const wallet = await repos.wallet.updateSettings(studentId, {
    budget: { monthlyTotal: input.monthlyBudget, limits: [] },
    incomeDay: input.incomeDay,
    resetDay: input.incomeDay ?? 1,
    setupDone: true,
  });
  if (input.goal) await repos.wallet.createGoal(studentId, input.goal);
  return wallet;
}
