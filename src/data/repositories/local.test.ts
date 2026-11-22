import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDb, MemoryStore } from '../db';
import { demoData } from '../demo-data';
import {
  zConversation,
  zMe,
  zMessage,
  zNotification,
  zParentLink,
  zPfeApplication,
  zPfeOffer,
  zPost,
  zStudyGroup,
  zTransaction,
  zWallet,
} from '../schemas';
import { createLocalRepositories } from './local';
import { type Repositories } from './types';

const TODAY = new Date('2026-12-05T10:00:00.000Z');
let store: MemoryStore;
let db: LocalDb;
let repos: Repositories;
let amineId: string;

beforeEach(async () => {
  store = new MemoryStore();
  db = await LocalDb.open(store, demoData, TODAY);
  repos = createLocalRepositories(db);
  amineId = (await repos.students.findByStudentId('tn24-00001'))!.id;
});

describe('students', () => {
  it('finds students by student ID and by email (case-insensitive)', async () => {
    const eya = await repos.students.findByStudentId(' TN24-00002 ');
    expect(eya?.firstName).toBe('Eya');
    expect((await repos.students.findByEmail(' EYA@example.com '))?.id).toBe(eya?.id);
    expect(await repos.students.findByStudentId('TN99-99999')).toBeNull();
  });

  it('returns /me with the computed checklist', async () => {
    const me = zMe.parse(await repos.students.getMe(amineId));
    expect(me.student.isFinalYear).toBe(true);
    expect(me.completion.items.find((i) => i.key === 'parent_invite')?.done).toBe(true);
  });

  it('persists updates across a reopen, and reset restores the snapshot', async () => {
    const eyaId = (await repos.students.findByStudentId('TN24-00002'))!.id;
    await repos.students.update(eyaId, { needs: ['rides', 'food'], onboardingCompleted: true });
    await db.flush();

    const reopened = createLocalRepositories(await LocalDb.open(store, demoData, TODAY));
    expect((await reopened.students.getById(eyaId))?.needs).toEqual(['rides', 'food']);

    await db.reset(TODAY);
    expect((await repos.students.getById(eyaId))?.needs).toEqual([]);
    expect(store.map.size).toBe(0);
  });
});

describe('delete account', () => {
  it('wipes the student and everything they own from the phone', async () => {
    const walletIds = db
      .all('wallets')
      .filter((w) => w.studentId === amineId)
      .map((w) => w.id);
    expect(walletIds.length).toBe(1);
    await repos.students.remove(amineId);
    expect(await repos.students.findByStudentId('tn24-00001')).toBeNull();
    expect(db.all('posts').some((p) => p.authorId === amineId)).toBe(false);
    expect(db.all('wallets').some((w) => w.studentId === amineId)).toBe(false);
    expect(db.all('transactions').some((t) => walletIds.includes(t.walletId))).toBe(false);
    expect(db.all('parentLinks').some((l) => l.studentId === amineId)).toBe(false);
    expect(db.all('notifications').some((n) => n.studentId === amineId)).toBe(false);
  });
});

describe('dates', () => {
  it('shifts the snapshot to today by whole days', () => {
    const shiftDays = 13; // 2026-11-22 -> 2026-12-05
    const raw = demoData.posts[0]!;
    const shifted = db.all('posts')[0]!;
    expect(Date.parse(shifted.createdAt) - Date.parse(raw.createdAt)).toBe(shiftDays * 86_400_000);
    const rawRide = demoData.posts.find((p) => p.type === 'ride')!;
    const ride = db.all('posts').find((p) => p.id === rawRide.id)!;
    expect(Date.parse(ride.details.departAt as string) - Date.parse(rawRide.details.departAt as string)).toBe(
      shiftDays * 86_400_000,
    );
  });

  it('moves saved changes forward with the rest of the data on a later day', async () => {
    await repos.students.update(amineId, { bio: 'changed' });
    await db.flush();
    const nextWeek = new Date(TODAY.getTime() + 7 * 86_400_000);
    const later = await LocalDb.open(store, demoData, nextWeek);
    const before = db.all('students').find((s) => s.id === amineId)!.createdAt;
    const after = later.all('students').find((s) => s.id === amineId)!.createdAt;
    expect(Date.parse(after) - Date.parse(before)).toBe(7 * 86_400_000);
    expect(later.all('students').find((s) => s.id === amineId)!.bio).toBe('changed');
  });
});

describe('posts', () => {
  it('lists every post as a valid domain post, newest first, with stable cursors', async () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await repos.posts.list({ cursor, limit: 50 }, amineId);
      for (const p of page.items) zPost.parse(p);
      seen.push(...page.items.map((p) => p.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    // Only verified students' posts are visible.
    const verified = new Set(demoData.students.filter((st) => st.verifiedAt).map((st) => st.id));
    expect(seen).toHaveLength(demoData.posts.filter((p) => verified.has(p.authorId)).length);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('filters by type, city and price, and marks saved posts', async () => {
    const rides = await repos.posts.list({ type: 'ride', limit: 50 }, amineId);
    expect(rides.items.every((p) => p.type === 'ride')).toBe(true);
    const cheapRooms = await repos.posts.list({ type: 'housing', maxPrice: 200_000, limit: 50 });
    for (const p of cheapRooms.items)
      if (p.type === 'housing') expect(p.details.rent).toBeLessThanOrEqual(200_000);
    const savedId = demoData.students.find((s) => s.id === amineId)!.savedPostIds[0]!;
    expect((await repos.posts.get(savedId, amineId))?.savedByMe).toBe(true);
    expect((await repos.posts.get(savedId))?.savedByMe).toBeUndefined();
  });

  it('returns comments with public authors only', async () => {
    const post = demoData.posts.find((p) => p.commentCount > 0)!;
    const comments = await repos.posts.listComments(post.id);
    expect(comments).toHaveLength(post.commentCount);
    expect(JSON.stringify(comments)).not.toMatch(/TN\d{2}-\d{5}/);
  });
});

describe('other pillars', () => {
  it('wallet, transactions and parent link', async () => {
    const wallet = zWallet.parse(await repos.wallet.getForStudent(amineId));
    expect(wallet.balance).toBe(146_500);
    const txs = await repos.wallet.listTransactions(amineId, { limit: 10 });
    for (const t of txs.items) zTransaction.parse(t);
    expect(zParentLink.parse(await repos.wallet.getParentLink(amineId)).inviteCode).toBe('TRB7K2');
  });

  it('PFE offers and applications', async () => {
    const offers = await repos.pfe.listOffers({ limit: 50 });
    for (const o of offers.items) zPfeOffer.parse(o);
    expect(offers.items[0]?.company?.name).toBeTruthy();
    const apps = await repos.pfe.listApplications(amineId);
    expect(apps.map((a) => zPfeApplication.parse(a).status).sort()).toEqual([
      'applied',
      'draft',
      'interview',
      'rejected',
    ]);
  });

  it('study groups, chat and notifications', async () => {
    const groups = await repos.study.listForStudent(amineId);
    expect(groups.length).toBeGreaterThanOrEqual(3);
    for (const g of groups) zStudyGroup.parse(g);

    const convs = await repos.chat.listConversations(amineId);
    for (const c of convs) zConversation.parse(c);
    expect(convs.some((c) => (c.unreadCount ?? 0) > 0)).toBe(true);
    const msgs = await repos.chat.listMessages(convs[0]!.id);
    for (const m of msgs.items) zMessage.parse(m);

    const notifs = await repos.notifications.list(amineId);
    for (const n of notifs.items) zNotification.parse(n);
    await repos.notifications.markAllRead(amineId);
    expect(await repos.notifications.unreadCount(amineId)).toBe(0);
  });
});

describe('timestamps', () => {
  it('never shows seeded content as posted in the future, even early in the morning', async () => {
    const morning = new Date('2026-12-05T05:00:00.000Z');
    const early = await LocalDb.open(new MemoryStore(), demoData, morning);
    for (const name of ['posts', 'notifications', 'messages', 'comments'] as const) {
      for (const r of early.all(name)) expect(r.createdAt <= morning.toISOString()).toBe(true);
    }
    // Event dates still look ahead: some rides leave later.
    expect(
      early
        .all('posts')
        .some((p) => p.type === 'ride' && (p.details.departAt as string) > morning.toISOString()),
    ).toBe(true);
  });
});
