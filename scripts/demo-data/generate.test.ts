import { describe, expect, it } from 'vitest';
import { demoData } from '@/data/demo-data';
import { STUDENT_ID_REGEX, zPostContent, zRecurringItem, zSavingsGoal, zTransaction } from '@/data/schemas';
import { DEMO_STUDENTS } from './demo';
import { ANCHOR, SEED_SIZES, buildDemoData } from './generate';
import { MONEY_STORIES, NO_WALLET } from './money';

describe('demo data generator', () => {
  const a = buildDemoData();

  it('matches the committed src/data/demo-data.json exactly (run `npm run data:generate` after changes)', () => {
    expect(demoData).toEqual(a);
  });

  it('is deterministic', () => {
    expect(buildDemoData()).toEqual(a);
  });

  it('keeps ids stable when the anchor changes', () => {
    const later = buildDemoData('2026-12-01T00:00:00.000Z');
    expect(later.students.map((s) => s.id)).toEqual(a.students.map((s) => s.id));
    expect(later.posts.map((p) => p.id)).toEqual(a.posts.map((p) => p.id));
    expect(a.anchor).toBe(ANCHOR);
  });

  it('has the planned sizes and the demo accounts', () => {
    expect(a.students).toHaveLength(SEED_SIZES.students + DEMO_STUDENTS.length);
    expect(a.posts).toHaveLength(
      SEED_SIZES.rides + SEED_SIZES.food + SEED_SIZES.housing + SEED_SIZES.study + SEED_SIZES.general,
    );
    for (const d of DEMO_STUDENTS) expect(a.students.some((s) => s.studentId === d.studentId)).toBe(true);
  });

  it('uses unique, well-formed student ids and card codes', () => {
    const ids = a.students.map((s) => s.studentId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of a.students) {
      expect(s.studentId).toMatch(STUDENT_ID_REGEX);
      expect(s.cardCode.startsWith(`AT1|${s.studentId}|`)).toBe(true);
    }
  });

  it('produces posts that match the discriminated union', () => {
    for (const p of a.posts) {
      const res = zPostContent.safeParse({ type: p.type, details: p.details });
      if (!res.success) throw new Error(`${p.type} post ${p.id}: ${res.error.message}`);
    }
  });

  it('keeps every wallet consistent: valid records, and the balance never goes below zero', () => {
    const balanceOf = (walletId: string) => {
      let balance = 0;
      const txs = a.transactions
        .filter((t) => t.walletId === walletId)
        .sort((x, y) => x.date.localeCompare(y.date));
      for (const t of txs) {
        zTransaction.parse(t);
        balance += t.type === 'income' ? t.amount : -t.amount;
        expect(balance).toBeGreaterThanOrEqual(0);
      }
      return balance;
    };
    for (const w of a.wallets) {
      const balance = balanceOf(w.id);
      const saved = a.savingsGoals
        .filter((g) => g.studentId === w.studentId)
        .reduce((acc, g) => acc + g.saved, 0);
      expect(saved).toBeLessThanOrEqual(balance);
    }
    for (const g of a.savingsGoals) zSavingsGoal.parse(g);
    for (const r of a.recurringItems) zRecurringItem.parse(r);
  });

  it('lands demo wallets on their story balances, and leaves Eya without a wallet', () => {
    for (const [studentId, story] of Object.entries(MONEY_STORIES)) {
      const s = a.students.find((x) => x.studentId === studentId)!;
      const w = a.wallets.find((x) => x.studentId === s.id)!;
      const balance = a.transactions
        .filter((t) => t.walletId === w.id)
        .reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0);
      expect(balance).toBe(story.balance);
    }
    for (const studentId of NO_WALLET) {
      const s = a.students.find((x) => x.studentId === studentId)!;
      expect(a.wallets.some((w) => w.studentId === s.id)).toBe(false);
    }
  });

  it('uses unique invite codes and transaction idempotency keys', () => {
    const codes = a.parentLinks.map((l) => l.inviteCode);
    expect(new Set(codes).size).toBe(codes.length);
    const keys = a.transactions.map((t) => t.idempotencyKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
