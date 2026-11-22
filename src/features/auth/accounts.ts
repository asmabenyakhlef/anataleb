/**
 * Account flows on top of the repositories: sign up, log in, password reset (mock email code), change password.
 * Plain TypeScript, so every rule is unit-tested. Error values are i18n keys under `validation.*`.
 */
import { type Repositories } from '@/data/repositories/types';
import { UNIVERSITIES } from '@/data/reference/tunisia';
import { type Lang, type Student } from '@/data/schemas';
import { type Hasher, hashPassword, isPasswordAcceptable } from './password';

export const MIN_AGE = 16;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface SignUpInput {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  university: string;
  faculty: string;
  year: number;
  photoUri: string | null;
  acceptedTerms: boolean;
  language: Lang;
}

export type SignUpField = keyof SignUpInput;
export type FieldErrors = Partial<Record<SignUpField, string>>;

/** Fields checked on each step of the sign-up stepper. */
export const SIGN_UP_STEPS: SignUpField[][] = [
  ['email', 'password', 'confirmPassword'],
  ['firstName', 'lastName', 'birthDate'],
  ['university', 'faculty', 'year'],
  ['photoUri', 'acceptedTerms'],
];

export const isEmail = (v: string) => EMAIL_RE.test(v.trim());

export function ageOn(birthDate: string, now: Date): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d) return -1;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

export function validateSignUp(
  input: SignUpInput,
  fields: SignUpField[],
  now: Date = new Date(),
): FieldErrors {
  const errors: FieldErrors = {};
  const check = (field: SignUpField, ok: boolean, key: string) => {
    if (fields.includes(field) && !ok && !errors[field]) errors[field] = key;
  };
  check('email', input.email.trim().length > 0, 'validation.required');
  check('email', isEmail(input.email), 'validation.email');
  check('password', isPasswordAcceptable(input.password), 'validation.password');
  check('confirmPassword', input.confirmPassword.length > 0, 'validation.required');
  check('confirmPassword', input.confirmPassword === input.password, 'validation.passwordMatch');
  check('firstName', input.firstName.trim().length >= 2, 'validation.name');
  check('lastName', input.lastName.trim().length >= 2, 'validation.name');
  check('birthDate', /^\d{4}-\d{2}-\d{2}$/.test(input.birthDate), 'validation.required');
  check('birthDate', ageOn(input.birthDate, now) >= MIN_AGE, 'validation.age');
  check('birthDate', ageOn(input.birthDate, now) <= 100, 'validation.age');
  const uni = UNIVERSITIES.find((u) => u.code === input.university);
  check('university', Boolean(uni), 'validation.required');
  check('faculty', Boolean(uni?.faculties.some((f) => f.code === input.faculty)), 'validation.required');
  check('year', Number.isInteger(input.year) && input.year >= 1 && input.year <= 7, 'validation.required');
  check('acceptedTerms', input.acceptedTerms, 'validation.terms');
  return errors;
}

export type SignUpResult = { ok: true; student: Student } | { ok: false; errors: FieldErrors };

export async function signUp(
  repos: Repositories,
  hasher: Hasher,
  input: SignUpInput,
  now: Date = new Date(),
): Promise<SignUpResult> {
  const errors = validateSignUp(input, SIGN_UP_STEPS.flat(), now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  if (await repos.accounts.isEmailTaken(input.email)) {
    return { ok: false, errors: { email: 'validation.emailTaken' } };
  }
  const salt = hasher.randomHex(16);
  const student = await repos.accounts.createAccount({
    email: input.email,
    passwordSalt: salt,
    passwordHash: await hashPassword(hasher, salt, input.password),
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: input.birthDate,
    university: input.university,
    faculty: input.faculty,
    year: input.year,
    photoUri: input.photoUri,
    language: input.language,
  });
  return { ok: true, student };
}

export type LogInResult = { ok: true; student: Student } | { ok: false; reason: 'invalid' };

/** Same answer for an unknown email and a wrong password, so accounts can't be probed. */
export async function logIn(
  repos: Repositories,
  hasher: Hasher,
  email: string,
  password: string,
): Promise<LogInResult> {
  const creds = await repos.accounts.getCredentials(email);
  if (!creds) return { ok: false, reason: 'invalid' };
  if ((await hashPassword(hasher, creds.salt, password)) !== creds.hash)
    return { ok: false, reason: 'invalid' };
  const student = await repos.students.getById(creds.studentId);
  return student ? { ok: true, student } : { ok: false, reason: 'invalid' };
}

export async function setNewPassword(
  repos: Repositories,
  hasher: Hasher,
  studentId: string,
  password: string,
) {
  const salt = hasher.randomHex(16);
  await repos.accounts.setPassword(studentId, salt, await hashPassword(hasher, salt, password));
}

export type ChangePasswordResult = { ok: true } | { ok: false; field: 'current' | 'next'; error: string };

export async function changePassword(
  repos: Repositories,
  hasher: Hasher,
  studentId: string,
  current: string,
  next: string,
): Promise<ChangePasswordResult> {
  const student = await repos.students.getById(studentId);
  const creds = student?.email ? await repos.accounts.getCredentials(student.email) : null;
  if (!creds || (await hashPassword(hasher, creds.salt, current)) !== creds.hash) {
    return { ok: false, field: 'current', error: 'validation.currentPassword' };
  }
  if (!isPasswordAcceptable(next)) return { ok: false, field: 'next', error: 'validation.password' };
  await setNewPassword(repos, hasher, studentId, next);
  return { ok: true };
}

const CODE_TTL_MS = 10 * 60_000;

/**
 * Mock "email a code" flow. There is no mail server: the screen shows the code in a demo notice.
 * Codes live in memory for 10 minutes.
 */
export function createResetCodes(random: () => number = Math.random) {
  const codes = new Map<string, { code: string; expiresAt: number }>();
  return {
    /** Returns the code to display, or null for an unknown email (the screen says the same either way). */
    async request(repos: Repositories, email: string, now = Date.now()): Promise<string | null> {
      const creds = await repos.accounts.getCredentials(email);
      if (!creds) return null;
      const code = String(Math.floor(random() * 1_000_000)).padStart(6, '0');
      codes.set(email.trim().toLowerCase(), { code, expiresAt: now + CODE_TTL_MS });
      return code;
    },
    verify(email: string, code: string, now = Date.now()): boolean {
      const entry = codes.get(email.trim().toLowerCase());
      return Boolean(entry && entry.expiresAt > now && entry.code === code.trim());
    },
    async reset(
      repos: Repositories,
      hasher: Hasher,
      email: string,
      code: string,
      password: string,
      now = Date.now(),
    ) {
      if (!this.verify(email, code, now)) return { ok: false as const, error: 'validation.code' };
      if (!isPasswordAcceptable(password)) return { ok: false as const, error: 'validation.password' };
      const creds = await repos.accounts.getCredentials(email);
      if (!creds) return { ok: false as const, error: 'validation.code' };
      await setNewPassword(repos, hasher, creds.studentId, password);
      codes.delete(email.trim().toLowerCase());
      return { ok: true as const };
    },
  };
}
