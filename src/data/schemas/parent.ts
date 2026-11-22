import { z } from 'zod';
import { zDateTime, zId, zLang, zPositiveMillimes } from './common';

export const zParent = z.object({
  id: zId,
  fullName: z.string(),
  email: z.email(),
  language: zLang,
  lowBalanceAlert: zPositiveMillimes.nullable(),
  createdAt: zDateTime,
});
export type Parent = z.infer<typeof zParent>;

/** Invite codes are short, human-typeable: 6 chars, no ambiguous letters. */
export const INVITE_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;
export const zInviteCode = z.string().trim().toUpperCase().regex(INVITE_CODE_REGEX, 'Invalid invite code');

export const zParentLink = z.object({
  id: zId,
  parentId: zId.nullable(),
  studentId: zId,
  inviteCode: zInviteCode,
  status: z.enum(['pending', 'active', 'revoked']),
  canTopUp: z.boolean(),
  canSeeTransactions: z.boolean(),
  expiresAt: zDateTime,
  createdAt: zDateTime,
});
export type ParentLink = z.infer<typeof zParentLink>;
