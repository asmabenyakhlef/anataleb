import { z } from 'zod';
import { zDateTime, zId } from './common';

export const VERIFICATION_STATUSES = ['unverified', 'pending', 'approved', 'rejected'] as const;
export const zVerificationStatus = z.enum(VERIFICATION_STATUSES);
export type VerificationStatus = z.infer<typeof zVerificationStatus>;

/** Proof of student status: the student card (front, optional back) or an enrollment certificate. */
export const zVerificationDocuments = z.object({
  kind: z.enum(['student_card', 'certificate']),
  /** Local photo URI. Seeded requests use `demo://…` placeholders. */
  front: z.string().min(1),
  back: z.string().nullable().optional(),
});
export type VerificationDocuments = z.infer<typeof zVerificationDocuments>;

export const zVerification = z.object({
  id: zId,
  studentId: zId,
  status: zVerificationStatus,
  documents: zVerificationDocuments.nullable(),
  submittedAt: zDateTime.nullable(),
  reviewedAt: zDateTime.nullable(),
  rejectionReason: z.string().nullable(),
  /** The student has seen the approval screen and entered the app. */
  acknowledged: z.boolean(),
});
export type Verification = z.infer<typeof zVerification>;
