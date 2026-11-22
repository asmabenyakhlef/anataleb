import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDb, MemoryStore } from '@/data/db';
import { demoData } from '@/data/demo-data';
import { createLocalRepositories } from '@/data/repositories/local';
import { type Repositories } from '@/data/repositories/types';
import { zRecurringItem, zSavingsGoal, zTransaction, zWallet } from '@/data/schemas';
import { AppError } from '@/lib/errors';
import { applyDueAllowances, completeSetup, crossedThresholds, payBill, recordExpense } from './actions';
import { periodOf } from './period';
import { balanceOf, budgetProgress } from './selectors';
import { budgetFacts, loadMoney, summarize } from './summary';
import { createSimulatedTerminal } from './terminal';

/** The snapshot day (dates are shifted so this is "today"). */
const TODAY = new Date('2026-11-22T10:00:00.000Z');
let db: LocalDb;
let repos: Repositories;
const ids: Record<string, string> = {};

beforeEach(async () => {
  db = await LocalDb.open(new MemoryStore(), demoData, TODAY);
  repos = createLocalRepositories(db);
  for (const name of ['amine', 'oussema', 'skander', 'eya', 'nour'])
    ids[name] = (await repos.students.findByEmail(`${name}@example.com`))!.id;
});

const insufficient = expect.objectContaining({ code: 'VALIDATION', message: 'insufficient_funds' });
const at = TODAY.toISOString();

describe('demo money stories', () => {
  it('Oussema is comfortable, Amine is fine, Skander is low, Eya has no wallet yet', async () => {
    const amine = (await loadMoney(repos, ids.amine!))!;
    const oussema = (await loadMoney(repos, ids.oussema!))!;
    const skander = (await loadMoney(repos, ids.skander!))!;
    expect(zWallet.parse(amine.wallet).balance).toBe(146_500);
    expect(oussema.wallet.balance).toBe(1_180_250);
    expect(skander.wallet.balance).toBe(9_400);
    expect(await loadMoney(repos, ids.eya!)).toBeNull();
    for (const s of [amine, oussema, skander]) {
      expect(balanceOf(s.transactions)).toBe(s.wallet.balance);
      s.transactions.forEach((t) => zTransaction.parse(t));
      s.goals.forEach((g) => zSavingsGoal.parse(g));
      s.recurring.forEach((r) => zRecurringItem.parse(r));
    }
    expect(summarize(skander, TODAY).isLow).toBe(true);
    expect(summarize(oussema, TODAY).isLow).toBe(false);
    expect(summarize(oussema, TODAY).safeToSpendToday).toBeGreaterThan(20_000);
  });

  it('gives each story the tips it was written for', async () => {
    const tips = async (name: string, hasCar = false) =>
      summarize((await loadMoney(repos, ids[name]!))!, TODAY, { hasCar }).insights.map((i) => i.kind);
    const amine = await tips('amine');
    expect(amine).toEqual(expect.arrayContaining(['rent_due', 'food_up', 'transport_rides', 'goal_behind']));
    const skander = await tips('skander', true);
    expect(skander[0]).toBe('runs_out');
    expect(skander).toContain('fuel_share');
    expect(await tips('oussema')).not.toContain('runs_out');
  });

  it('shares anonymous budget facts with the AI assistant', async () => {
    const facts = budgetFacts((await loadMoney(repos, ids.amine!))!, TODAY);
    expect(facts.balance).toBe(146_500);
    expect(facts.monthlyBudget).toBe(300_000);
    expect(String(facts.tips)).toContain('food_up');
    expect(JSON.stringify(facts)).not.toMatch(/Trabelsi|TN24/);
  });
});

describe('transactions', () => {
  it('never lets an expense take the balance below zero', async () => {
    await expect(
      repos.wallet.addTransaction(ids.skander!, {
        type: 'expense',
        amount: 9_401,
        category: 'food',
        source: 'manual',
      }),
    ).rejects.toEqual(insufficient);
    const ok = await repos.wallet.addTransaction(ids.skander!, {
      type: 'expense',
      amount: 9_400,
      category: 'food',
      source: 'manual',
      note: '  Lablebi  ',
    });
    expect(ok.note).toBe('Lablebi');
    expect((await repos.wallet.getForStudent(ids.skander!))!.balance).toBe(0);
  });

  it('edits the category and note, deletes with undo, and refuses to delete income already spent', async () => {
    const s = ids.skander!;
    const t = await repos.wallet.addTransaction(s, {
      type: 'expense',
      amount: 2_000,
      category: 'other',
      source: 'manual',
    });
    const edited = await repos.wallet.updateTransaction(s, t.id, { category: 'food', note: 'Sandwich' });
    expect(edited).toMatchObject({ category: 'food', note: 'Sandwich' });
    const removed = await repos.wallet.deleteTransaction(s, t.id);
    expect((await repos.wallet.getForStudent(s))!.balance).toBe(9_400);
    await repos.wallet.restoreTransaction(s, removed);
    expect((await repos.wallet.getForStudent(s))!.balance).toBe(7_400);
    const allowance = (await repos.wallet.allTransactions(s)).find(
      (x) => x.type === 'income' && x.amount === 150_000,
    )!;
    await expect(repos.wallet.deleteTransaction(s, allowance.id)).rejects.toEqual(insufficient);
  });
});

describe('budget alerts', () => {
  it('detects crossing 80 % and 100 %, once per line', () => {
    const budget = { monthlyTotal: 100_000, limits: [{ category: 'food' as const, limit: 10_000 }] };
    const month = periodOf('month', TODAY);
    const t = (amount: number) => ({
      type: 'expense' as const,
      amount,
      category: 'food' as const,
      date: at,
      merchantName: null,
    });
    const p = (txs: ReturnType<typeof t>[]) => budgetProgress(budget, txs, month);
    expect(crossedThresholds(p([t(7_000)]), p([t(7_000), t(1_500)]))).toEqual([
      { category: 'food', percent: 80 },
    ]);
    expect(crossedThresholds(p([t(7_000)]), p([t(7_000), t(4_000)]))).toEqual([
      { category: 'food', percent: 100 },
    ]);
    expect(crossedThresholds(p([t(9_000)]), p([t(9_000), t(500)]))).toEqual([]);
  });

  it('sends in-app notifications for budget lines and a low balance', async () => {
    const s = ids.oussema!;
    await repos.wallet.updateSettings(s, {
      budget: { monthlyTotal: 5_000_000, limits: [{ category: 'other', limit: 20_000 }] },
      lowBalanceThreshold: 1_180_000,
    });
    const { alerts } = await recordExpense(
      repos,
      s,
      { amount: 17_000, category: 'other', source: 'manual', date: at },
      TODAY,
    );
    expect(alerts).toEqual([{ category: 'other', percent: 80 }]);
    const kinds = (await repos.notifications.list(s, { limit: 5 })).items.map((n) => [n.kind, n.params]);
    expect(kinds).toContainEqual(['budget_alert', { category: 'other', percent: 80 }]);
    expect(kinds).toContainEqual(['wallet_low', { amount: 1_180_250 - 17_000 }]);
  });
});

describe('savings goals', () => {
  it('deposits only free money and withdraws only what was saved', async () => {
    const s = ids.skander!;
    const goal = await repos.wallet.createGoal(s, { name: ' Permis ', target: 900_000, deadline: null });
    expect(goal.name).toBe('Permis');
    await repos.wallet.moveToGoal(s, goal.id, 5_000);
    await expect(repos.wallet.moveToGoal(s, goal.id, 4_401)).rejects.toEqual(insufficient);
    // Savings stay in the balance, but the free part shrinks.
    expect(summarize((await loadMoney(repos, s))!, TODAY).setAside).toBe(5_000);
    await expect(repos.wallet.moveToGoal(s, goal.id, -6_000)).rejects.toBeInstanceOf(AppError);
    expect((await repos.wallet.moveToGoal(s, goal.id, -5_000)).saved).toBe(0);
  });
});

describe('recurring money', () => {
  it('adds due allowances once and moves their date forward', async () => {
    const s = ids.amine!;
    const later = new Date(TODAY.getTime() + 9 * 86_400_000); // two Mondays later
    expect(await applyDueAllowances(repos, s, later)).toBe(2);
    expect(await applyDueAllowances(repos, s, later)).toBe(0);
    expect((await repos.wallet.getForStudent(s))!.balance).toBe(146_500 + 2 * 60_000);
    const parentTx = (await repos.wallet.allTransactions(s))[0]!;
    expect(parentTx).toMatchObject({ type: 'income', source: 'parent' });
    const allowance = (await repos.wallet.listRecurring(s)).find((r) => r.kind === 'allowance')!;
    expect(new Date(allowance.nextDate).getTime()).toBeGreaterThan(later.getTime());
  });

  it('pays a bill and schedules the next one', async () => {
    const s = ids.amine!;
    const rent = (await repos.wallet.listRecurring(s)).find((r) => r.kind === 'rent')!;
    await payBill(repos, s, rent, TODAY);
    expect((await repos.wallet.getForStudent(s))!.balance).toBe(146_500 - 45_000);
    const next = (await repos.wallet.listRecurring(s)).find((r) => r.id === rent.id)!;
    expect(new Date(next.nextDate).getMonth()).toBe((new Date(rent.nextDate).getMonth() + 1) % 12);
  });
});

describe('new student setup', () => {
  it('creates the wallet with a budget, an income day and a first goal', async () => {
    const s = ids.eya!;
    const w = await completeSetup(repos, s, {
      monthlyBudget: 250_000,
      incomeDay: 3,
      goal: { name: 'Laptop', target: 1_200_000, deadline: null },
    });
    expect(w).toMatchObject({
      balance: 0,
      setupDone: true,
      incomeDay: 3,
      resetDay: 3,
      budget: { monthlyTotal: 250_000 },
    });
    expect(await repos.wallet.listGoals(s)).toHaveLength(1);
    // Creating again keeps the same wallet.
    expect((await repos.wallet.createWallet(s)).id).toBe(w.id);
  });
});

describe('parents', () => {
  it('shows the invite code and linked parents, and adds parent top-ups as income', async () => {
    const skander = await repos.wallet.getParentInfo(ids.skander!);
    expect(skander).toEqual({ inviteCode: 'K7M2QA', links: [] });
    const amine = await repos.wallet.getParentInfo(ids.amine!);
    expect(amine.links.map((l) => l.parentName)).toEqual(['Mounir Trabelsi']);
    expect(amine.inviteCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const tx = await repos.wallet.parentTopUp(ids.amine!, amine.links[0]!.id, 20_000);
    expect(tx).toMatchObject({
      type: 'income',
      source: 'parent',
      merchantName: 'Mounir Trabelsi',
      test: true,
    });
    await expect(repos.wallet.parentTopUp(ids.skander!, amine.links[0]!.id, 20_000)).rejects.toBeInstanceOf(
      AppError,
    );
  });
});

describe('simulated tap-to-pay', () => {
  it('charges once per token and never goes negative', async () => {
    const s = ids.amine!;
    const terminal = createSimulatedTerminal(repos, { tapDelayMs: 1, now: () => TODAY });
    const merchant = (await repos.wallet.listMerchants('Sousse')).find((m) => m.category === 'food')!;
    const { token } = await terminal.waitForTap(merchant);
    const receipt = await terminal.charge({ studentId: s, merchant, amount: 4_500, token });
    expect(receipt.transaction).toMatchObject({
      type: 'expense',
      source: 'payment',
      merchantId: merchant.id,
      category: 'food',
    });
    expect(receipt.balanceAfter).toBe(142_000);
    const again = await terminal.charge({ studentId: s, merchant, amount: 4_500, token });
    expect(again.transaction.id).toBe(receipt.transaction.id);
    expect(again.balanceAfter).toBe(142_000);
    await expect(
      terminal.charge({ studentId: s, merchant, amount: 142_001, token: 'other' }),
    ).rejects.toEqual(insufficient);
  });

  it('can be cancelled while waiting for the tap', async () => {
    const terminal = createSimulatedTerminal(repos, { tapDelayMs: 10_000 });
    const merchant = (await repos.wallet.listMerchants())[0]!;
    const ctrl = new AbortController();
    const wait = terminal.waitForTap(merchant, ctrl.signal);
    ctrl.abort();
    await expect(wait).rejects.toMatchObject({ name: 'AbortError' });
  });
});
