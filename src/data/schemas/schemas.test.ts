import { describe, expect, it } from 'vitest';
import { zStudentId, zPage } from './common';
import { zPost, zPostContent } from './post';
import { zInviteCode } from './parent';
import { zTransaction } from './wallet';
import { dinarsToMillimes, formatMoney, parseAmount } from '@/lib/money';

const author = {
  id: '64b000000000000000000001',
  displayName: 'Demo S.',
  avatarColor: '#526984',
  university: 'US',
  verified: true,
};

const iso = '2026-11-22T10:00:00.000Z';

describe('student id', () => {
  it('normalizes case and whitespace', () => {
    expect(zStudentId.parse('  tn24-00001 ')).toBe('TN24-00001');
  });
  it('rejects other formats', () => {
    expect(zStudentId.safeParse('12345678').success).toBe(false);
    expect(zStudentId.safeParse('TN24-0001').success).toBe(false);
  });
});

describe('post discriminated union', () => {
  const ride = {
    type: 'ride',
    details: {
      kind: 'offer',
      from: { city: 'Sousse', spot: 'Sahloul' },
      to: { city: 'Tunis' },
      departAt: iso,
      seatsTotal: 3,
      seatsTaken: 1,
      contribution: 0,
      status: 'open',
    },
  };

  it('accepts a valid ride', () => {
    expect(zPostContent.parse(ride).type).toBe('ride');
  });

  it('rejects details that belong to another type', () => {
    const wrong = { type: 'food', details: ride.details };
    expect(zPostContent.safeParse(wrong).success).toBe(false);
  });

  it('parses a full post with base fields', () => {
    const post = zPost.parse({
      ...ride,
      id: '64b000000000000000000002',
      author,
      title: 'Sousse to Tunis Friday',
      body: '',
      city: 'Sousse',
      commentCount: 0,
      saveCount: 2,
      createdAt: iso,
      updatedAt: iso,
    });
    expect(post.type === 'ride' && post.details.seatsTotal).toBe(3);
  });

  it('rejects an unknown city', () => {
    const bad = { ...ride, details: { ...ride.details, to: { city: 'Paris' } } };
    expect(zPostContent.safeParse(bad).success).toBe(false);
  });
});

describe('pagination envelope', () => {
  it('requires nextCursor to be present (null at the end)', () => {
    const page = zPage(zStudentId);
    expect(page.safeParse({ items: ['TN24-00001'] }).success).toBe(false);
    expect(page.parse({ items: ['TN24-00001'], nextCursor: null }).items).toHaveLength(1);
  });
});

describe('invite code', () => {
  it('accepts 6 unambiguous chars', () => {
    expect(zInviteCode.parse('k7m2qa')).toBe('K7M2QA');
  });
  it('rejects ambiguous characters O, 0, I, 1', () => {
    expect(zInviteCode.safeParse('O0I1AB').success).toBe(false);
  });
});

describe('wallet transaction', () => {
  const tx = {
    id: '64b000000000000000000003',
    walletId: '64b000000000000000000004',
    type: 'expense',
    amount: 2500,
    category: 'food',
    merchantId: null,
    merchantName: 'Café du Campus',
    note: null,
    date: iso,
    source: 'manual',
    parentId: null,
    idempotencyKey: 'tok_1',
    test: true,
    createdAt: iso,
  };
  it('accepts a valid expense', () => {
    expect(zTransaction.safeParse(tx).success).toBe(true);
  });
  it('stores amounts as positive integer millimes, with the direction in type', () => {
    expect(zTransaction.safeParse({ ...tx, amount: -2500 }).success).toBe(false);
    expect(zTransaction.safeParse({ ...tx, amount: 2.5 }).success).toBe(false);
    expect(zTransaction.safeParse({ ...tx, category: 'cafe' }).success).toBe(false);
  });
});

describe('money', () => {
  it('formats with three decimals and DT in every language', () => {
    expect(formatMoney(12500)).toBe('12.500 DT');
    expect(formatMoney(-750)).toBe('−0.750 DT');
    expect(formatMoney(5, 'ar')).toBe('0.005 DT');
    expect(formatMoney(1_240_500, 'en')).toBe('1,240.500 DT');
    expect(formatMoney(1_240_500, 'fr')).toBe('1 240,500 DT');
  });
  it('has a compact form and an explicit sign', () => {
    expect(formatMoney(86_500, 'en', { compact: true })).toBe('86.5 DT');
    expect(formatMoney(12_000, 'fr', { compact: true })).toBe('12 DT');
    expect(formatMoney(4_200, 'en', { signed: true })).toBe('+4.200 DT');
  });
  it('parses typed amounts', () => {
    expect(parseAmount('12')).toBe(12_000);
    expect(parseAmount(' 3,2 ')).toBe(3_200);
    expect(parseAmount('0.005')).toBe(5);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('1.2345')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
  it('converts dinars without float drift', () => {
    expect(dinarsToMillimes(0.1 + 0.2)).toBe(300);
  });
});
