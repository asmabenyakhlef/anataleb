/** Password rules and hashing. The hash function is injected: expo-crypto in the app, Node in tests. */

export interface Hasher {
  /** Lowercase hex SHA-256 of a UTF-8 string. */
  sha256(text: string): Promise<string>;
  randomHex(bytes: number): string;
}

export const PASSWORD_MIN_LENGTH = 8;

/** Same scheme as the demo data generator: sha256(`${salt}:${password}`). */
export function hashPassword(hasher: Hasher, salt: string, password: string): Promise<string> {
  return hasher.sha256(`${salt}:${password}`);
}

/** At least 8 characters with a letter and a digit. */
export function isPasswordAcceptable(pw: string): boolean {
  return pw.length >= PASSWORD_MIN_LENGTH && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

export type StrengthKey = 'weak' | 'fair' | 'good' | 'strong';

/** 0-4 score for the strength meter. */
export function passwordStrength(pw: string): { score: number; key: StrengthKey } {
  if (!pw) return { score: 0, key: 'weak' };
  let score = 0;
  if (pw.length >= PASSWORD_MIN_LENGTH) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (!isPasswordAcceptable(pw)) score = Math.min(score, 1);
  const capped = Math.min(score, 4);
  const key: StrengthKey = capped <= 1 ? 'weak' : capped === 2 ? 'fair' : capped === 3 ? 'good' : 'strong';
  return { score: capped, key };
}
