/// <reference types="node" />
import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDb, MemoryStore } from '@/data/db';
import { demoData } from '@/data/demo-data';
import { createLocalRepositories } from '@/data/repositories/local';
import { type Repositories } from '@/data/repositories/types';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../../scripts/demo-data/demo';
import {
  type SignUpInput,
  ageOn,
  changePassword,
  createResetCodes,
  logIn,
  signUp,
  validateSignUp,
} from './accounts';
import { type Hasher, passwordStrength } from './password';
import { SESSION_TTL_MS, createSessionStore, type SessionStorage } from './session';

const TODAY = new Date('2026-11-22T10:00:00.000Z');
const hasher: Hasher = {
  sha256: async (t) => createHash('sha256').update(t, 'utf8').digest('hex'),
  randomHex: (n) => randomBytes(n).toString('hex'),
};

let repos: Repositories;
beforeEach(async () => {
  repos = createLocalRepositories(await LocalDb.open(new MemoryStore(), demoData, TODAY));
});

const newStudent = (over: Partial<SignUpInput> = {}): SignUpInput => ({
  email: 'new.student@example.com',
  password: 'Sahel2026x',
  confirmPassword: 'Sahel2026x',
  firstName: 'Rayen',
  lastName: 'Ghanmi',
  birthDate: '2005-03-14',
  university: 'US',
  faculty: 'ENISO',
  year: 2,
  photoUri: null,
  acceptedTerms: true,
  language: 'ar',
  ...over,
});

describe('demo logins', () => {
  it('every documented account logs in with the documented password', async () => {
    for (const { email } of Object.values(DEMO_ACCOUNTS)) {
      const res = await logIn(repos, hasher, email.toUpperCase(), DEMO_PASSWORD);
      expect(res.ok, email).toBe(true);
    }
  });

  it('each verification status is represented', async () => {
    const statuses = new Set<string>();
    for (const [sid] of Object.entries(DEMO_ACCOUNTS)) {
      const s = (await repos.students.findByStudentId(sid))!;
      statuses.add((await repos.verification.getForStudent(s.id)).status);
    }
    expect([...statuses].sort()).toEqual(['approved', 'pending', 'rejected', 'unverified']);
  });

  it('a wrong password and an unknown email give the same answer', async () => {
    expect(await logIn(repos, hasher, 'amine@example.com', 'nope')).toEqual({ ok: false, reason: 'invalid' });
    expect(await logIn(repos, hasher, 'ghost@example.com', DEMO_PASSWORD)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

describe('sign up', () => {
  it('validates each field with an i18n key', () => {
    const bad = newStudent({
      email: 'nope',
      password: 'short',
      confirmPassword: 'other',
      firstName: 'A',
      birthDate: '2015-01-01',
      faculty: 'FST',
      acceptedTerms: false,
    });
    const errors = validateSignUp(bad, Object.keys(bad) as (keyof SignUpInput)[], TODAY);
    expect(errors).toMatchObject({
      email: 'validation.email',
      password: 'validation.password',
      confirmPassword: 'validation.passwordMatch',
      firstName: 'validation.name',
      birthDate: 'validation.age',
      faculty: 'validation.required',
      acceptedTerms: 'validation.terms',
    });
  });

  it('enforces the 16-year minimum on the exact day', () => {
    expect(ageOn('2010-11-22', TODAY)).toBe(16);
    expect(ageOn('2010-11-23', TODAY)).toBe(15);
  });

  it('creates an unverified account that can log in, and rejects a taken email', async () => {
    const res = await signUp(repos, hasher, newStudent(), TODAY);
    if (!res.ok) throw new Error(JSON.stringify(res.errors));
    expect(res.student.studentId).toMatch(/^TN26-9\d{4}$/);
    expect((await repos.verification.getForStudent(res.student.id)).status).toBe('unverified');
    expect((await logIn(repos, hasher, 'New.Student@example.com', 'Sahel2026x')).ok).toBe(true);

    const again = await signUp(repos, hasher, newStudent(), TODAY);
    expect(again).toEqual({ ok: false, errors: { email: 'validation.emailTaken' } });
  });

  it('never stores the password itself', async () => {
    const res = await signUp(repos, hasher, newStudent(), TODAY);
    expect(JSON.stringify(res)).not.toContain('Sahel2026x');
    const creds = await repos.accounts.getCredentials('new.student@example.com');
    expect(creds?.hash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('passwords', () => {
  it('scores strength', () => {
    expect(passwordStrength('abc').key).toBe('weak');
    expect(passwordStrength('abcdefgh').key).toBe('weak');
    expect(passwordStrength('abcdefg1').key).toBe('fair');
    expect(passwordStrength('Abcdefgh1234!').key).toBe('strong');
  });

  it('resets with a valid code only, then logs in with the new password', async () => {
    const codes = createResetCodes(() => 0.123456);
    const code = await codes.request(repos, 'eya@example.com', 1000);
    expect(code).toBe('123456');
    expect(await codes.request(repos, 'ghost@example.com')).toBeNull();
    expect(await codes.reset(repos, hasher, 'eya@example.com', '000000', 'Newpass2026', 2000)).toEqual({
      ok: false,
      error: 'validation.code',
    });
    expect((await codes.reset(repos, hasher, 'eya@example.com', '123456', 'Newpass2026', 2000)).ok).toBe(
      true,
    );
    expect((await logIn(repos, hasher, 'eya@example.com', 'Newpass2026')).ok).toBe(true);
    expect((await logIn(repos, hasher, 'eya@example.com', DEMO_PASSWORD)).ok).toBe(false);
  });

  it('expires reset codes after 10 minutes', async () => {
    const codes = createResetCodes(() => 0.5);
    await codes.request(repos, 'eya@example.com', 0);
    expect(codes.verify('eya@example.com', '500000', 9 * 60_000)).toBe(true);
    expect(codes.verify('eya@example.com', '500000', 11 * 60_000)).toBe(false);
  });

  it('changes the password only with the right current one', async () => {
    const amine = (await repos.students.findByEmail('amine@example.com'))!;
    expect(await changePassword(repos, hasher, amine.id, 'wrong', 'Another2026')).toMatchObject({
      ok: false,
      field: 'current',
    });
    expect(await changePassword(repos, hasher, amine.id, DEMO_PASSWORD, 'Another2026')).toEqual({ ok: true });
    expect((await logIn(repos, hasher, 'amine@example.com', 'Another2026')).ok).toBe(true);
  });
});

describe('verification (VerificationRepository)', () => {
  it('submit -> pending -> admin approves -> verified, notified, then acknowledged', async () => {
    const eya = (await repos.students.findByEmail('eya@example.com'))!;
    const v = await repos.verification.submit(eya.id, { kind: 'certificate', front: 'file:///cert.jpg' });
    expect(v.status).toBe('pending');
    const pending = await repos.verification.listPending();
    expect(pending.map((p) => p.student.email)).toContain('eya@example.com');

    await repos.verification.approve(v.id);
    expect((await repos.students.getById(eya.id))?.verifiedAt).toBeTruthy();
    const after = await repos.verification.getForStudent(eya.id);
    expect(after).toMatchObject({ status: 'approved', acknowledged: false });
    const notifs = await repos.notifications.list(eya.id);
    expect(notifs.items[0]?.kind).toBe('verification_approved');

    await repos.verification.acknowledge(eya.id);
    expect((await repos.verification.getForStudent(eya.id)).acknowledged).toBe(true);
  });

  it('reject needs a reason, keeps the student unverified, and allows a resubmission', async () => {
    const eya = (await repos.students.findByEmail('eya@example.com'))!;
    const v = await repos.verification.submit(eya.id, {
      kind: 'student_card',
      front: 'file:///f.jpg',
      back: null,
    });
    await expect(repos.verification.reject(v.id, ' ')).rejects.toMatchObject({ code: 'VALIDATION' });
    await repos.verification.reject(v.id, 'Blurry photo');
    expect(await repos.verification.getForStudent(eya.id)).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Blurry photo',
    });
    expect((await repos.students.getById(eya.id))?.verifiedAt).toBeNull();
    const again = await repos.verification.submit(eya.id, { kind: 'certificate', front: 'file:///c.jpg' });
    expect(again).toMatchObject({ status: 'pending', rejectionReason: null });
  });

  it('an approved student cannot resubmit', async () => {
    const amine = (await repos.students.findByEmail('amine@example.com'))!;
    await expect(
      repos.verification.submit(amine.id, { kind: 'certificate', front: 'file:///x.jpg' }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});

describe('session store', () => {
  const memory = (): SessionStorage & { map: Map<string, string> } => {
    const map = new Map<string, string>();
    return {
      map,
      get: async (k) => map.get(k) ?? null,
      set: async (k, v) => void map.set(k, v),
      remove: async (k) => void map.delete(k),
    };
  };

  it('signs in, survives a restart, and signs out', async () => {
    const storage = memory();
    const a = createSessionStore(storage, () => TODAY);
    await a.getState().hydrate();
    expect(a.getState().status).toBe('signedOut');
    await a.getState().signIn({ id: 'abc', studentId: 'TN24-00001' });
    const b = createSessionStore(storage, () => TODAY);
    await b.getState().hydrate();
    expect(b.getState()).toMatchObject({ status: 'signedIn', session: { studentId: 'abc' } });
    await b.getState().signOut();
    expect(storage.map.size).toBe(0);
  });

  it('treats an expired session as signed out and raises the notice once', async () => {
    const storage = memory();
    await createSessionStore(storage, () => TODAY)
      .getState()
      .signIn({ id: 'abc', studentId: 'TN24-00001' });
    const later = createSessionStore(storage, () => new Date(TODAY.getTime() + SESSION_TTL_MS + 1));
    await later.getState().hydrate();
    expect(later.getState()).toMatchObject({ status: 'signedOut', expiredNotice: true });
  });
});
