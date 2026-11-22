import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDb, MemoryStore } from '../db';
import { demoData } from '../demo-data';
import { type NewPost } from '../schemas';
import { createLocalRepositories } from './local';
import { type Repositories } from './types';

const TODAY = new Date('2026-11-22T10:00:00.000Z');
let repos: Repositories;
let amine: string;
let oussema: string;
let skander: string;
let nour: string;

beforeEach(async () => {
  repos = createLocalRepositories(await LocalDb.open(new MemoryStore(), demoData, TODAY));
  amine = (await repos.students.findByEmail('amine@example.com'))!.id;
  oussema = (await repos.students.findByEmail('oussema@example.com'))!.id;
  skander = (await repos.students.findByEmail('skander@example.com'))!.id;
  nour = (await repos.students.findByEmail('nour@example.com'))!.id;
});

const ride = (seats: number): NewPost => ({
  type: 'ride',
  title: 'Sousse → Tunis',
  body: '',
  city: 'Sousse',
  details: {
    kind: 'offer',
    from: { city: 'Sousse' },
    to: { city: 'Tunis' },
    departAt: new Date(Date.now() + 86_400_000).toISOString(),
    seatsTotal: seats,
    seatsTaken: 0,
    contribution: 0,
    status: 'open',
    passengerIds: [],
  },
});

describe('posts', () => {
  it('publishes at the top of the feed; unverified students cannot post', async () => {
    const created = await repos.posts.create(amine, ride(2));
    const feed = await repos.posts.list({ types: ['ride'], limit: 1 }, amine);
    expect(feed.items[0]?.id).toBe(created.id);
    await expect(repos.posts.create(nour, ride(2))).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('rejects details that do not match the type', async () => {
    const bad = { ...ride(2), details: { tag: 'question' } } as unknown as NewPost;
    await expect(repos.posts.create(amine, bad)).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('ride claims fill seats, then the ride is full; leaving reopens it', async () => {
    const p = await repos.posts.create(amine, ride(1));
    expect(await repos.posts.claim(p.id, amine)).toEqual({ ok: false, reason: 'own_post' });
    const first = await repos.posts.claim(p.id, oussema);
    expect(first.ok && first.post.type === 'ride' && first.post.details.status).toBe('full');
    expect(await repos.posts.claim(p.id, skander)).toEqual({ ok: false, reason: 'full' });
    const left = await repos.posts.leave(p.id, oussema);
    expect(left?.type === 'ride' && left.details.status).toBe('open');
  });

  it('likes, comments and claims notify the author (never yourself)', async () => {
    const p = await repos.posts.create(amine, ride(3));
    const seen = new Set((await repos.notifications.list(amine, { limit: 200 })).items.map((n) => n.id));
    await repos.posts.toggleLike(p.id, oussema);
    await repos.posts.addComment(p.id, skander, 'نجي معاك؟');
    await repos.posts.claim(p.id, skander);
    await repos.posts.toggleLike(p.id, amine);
    const fresh = (await repos.notifications.list(amine, { limit: 200 })).items.filter(
      (n) => !seen.has(n.id),
    );
    expect(fresh.map((n) => n.kind).sort()).toEqual(['post_claimed', 'post_commented', 'post_liked']);
    const after = await repos.posts.get(p.id, oussema);
    expect(after).toMatchObject({ likeCount: 2, likedByMe: true, commentCount: 1 });
  });

  it('save, hide and block shape what a student sees', async () => {
    const p = await repos.posts.create(amine, ride(3));
    expect((await repos.posts.toggleSave(p.id, oussema)).savedByMe).toBe(true);
    const saved = await repos.posts.list({ savedOnly: true, limit: 50 }, oussema);
    expect(saved.items.map((x) => x.id)).toContain(p.id);
    await repos.posts.hide(p.id, oussema);
    expect((await repos.posts.list({ limit: 200 }, oussema)).items.map((x) => x.id)).not.toContain(p.id);
    await repos.students.block(skander, amine);
    expect((await repos.posts.list({ authorId: amine, limit: 50 }, skander)).items).toHaveLength(0);
  });

  it('filters rentals by type, roommates and price, sorted by price', async () => {
    const page = await repos.posts.list(
      {
        type: 'housing',
        rentalTypes: ['single_room', 'free_bed'],
        maxRoommates: 1,
        maxPrice: 400_000,
        sort: 'price_asc',
        limit: 50,
      },
      amine,
    );
    const rents = page.items.map((p) => (p.type === 'housing' ? p.details.rent : -1));
    expect(rents.length).toBeGreaterThan(0);
    expect([...rents].sort((a, b) => a - b)).toEqual(rents);
    for (const p of page.items) {
      if (p.type !== 'housing') throw new Error('not housing');
      expect(['single_room', 'free_bed']).toContain(p.details.rentalType);
      expect(p.details.rent).toBeLessThanOrEqual(400_000);
    }
  });

  it('counts posts newer than a moment (New posts pill)', async () => {
    const since = new Date().toISOString();
    await new Promise((r) => setTimeout(r, 5));
    await repos.posts.create(oussema, { ...ride(2), title: 'Fresh ride' });
    expect(await repos.posts.countNewer({ types: ['ride'] }, since, amine)).toBe(1);
    expect(await repos.posts.countNewer({ types: ['ride'] }, since, oussema)).toBe(0);
  });
});

describe('chat', () => {
  it('starts one direct conversation per pair, tracks unread and notifies', async () => {
    const c1 = await repos.chat.getOrCreateDirect(amine, skander);
    const c2 = await repos.chat.getOrCreateDirect(skander, amine);
    expect(c2.id).toBe(c1.id);
    const before = await repos.chat.unreadTotal(skander);
    const seen = new Set((await repos.notifications.list(skander, { limit: 200 })).items.map((n) => n.id));
    await repos.chat.send(c1.id, amine, 'Salut! Still a seat?');
    expect(await repos.chat.unreadTotal(skander)).toBe(before + 1);
    const fresh = (await repos.notifications.list(skander, { limit: 200 })).items.filter(
      (n) => !seen.has(n.id),
    );
    expect(fresh.map((n) => n.kind)).toEqual(['message']);
    await repos.chat.markRead(c1.id, skander);
    expect(await repos.chat.unreadTotal(skander)).toBe(before);
  });
});

describe('PFE', () => {
  it('apply, then track interview and acceptance', async () => {
    const offer = (await repos.pfe.listOffers({ level: 'engineering', openOnly: true, limit: 1 }, oussema))
      .items[0]!;
    const app = await repos.pfe.apply(offer.id, oussema);
    expect(app.status).toBe('applied');
    expect((await repos.pfe.apply(offer.id, oussema)).id).toBe(app.id);
    await repos.pfe.setApplicationStatus(app.id, 'interview');
    const done = await repos.pfe.setApplicationStatus(app.id, 'accepted');
    expect(done.history.map((h) => h.status)).toEqual(['applied', 'interview', 'accepted']);
  });

  it('has 40+ offers, filters by level and saves offers', async () => {
    const all = await repos.pfe.listOffers({ limit: 200 });
    expect(all.items.length).toBeGreaterThanOrEqual(40);
    const licence = await repos.pfe.listOffers({ level: 'licence', limit: 200 });
    expect(licence.items.every((o) => o.levels.includes('licence'))).toBe(true);
    expect(licence.items.some((o) => o.field === 'software' || o.field === 'data_ai')).toBe(true);
    const id = all.items[0]!.id;
    expect(await repos.pfe.toggleSave(id, amine)).toBe(true);
    expect((await repos.pfe.listOffers({ savedBy: amine, limit: 50 })).items.map((o) => o.id)).toEqual([id]);
  });
});
