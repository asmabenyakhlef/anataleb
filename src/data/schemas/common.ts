import { z } from 'zod';
import { CITIES } from '../reference/tunisia';

/** Record id: 24-char hex string (same format as the original MongoDB ids, so the demo data kept its ids). */
export const zId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
export type Id = z.infer<typeof zId>;

/** ISO 8601 date-time string (API transport format for dates). */
export const zDateTime = z.iso.datetime({ offset: true });

/** Synthetic student ID format, e.g. TN24-00001. */
export const STUDENT_ID_REGEX = /^TN\d{2}-\d{5}$/;
export const zStudentId = z
  .string()
  .trim()
  .toUpperCase()
  .regex(STUDENT_ID_REGEX, 'Student ID looks like TN24-00001');

export const zCity = z.enum(CITIES);

/**
 * Money is stored and transported as integer millimes (1 TND = 1000 millimes),
 * so there is never floating point drift in balances.
 */
export const zMillimes = z.number().int();
export const zPositiveMillimes = z.number().int().positive();

export const zLang = z.enum(['en', 'ar', 'fr']);
export type Lang = z.infer<typeof zLang>;

export const NEEDS = ['rides', 'food', 'housing', 'pfe', 'study', 'wallet'] as const;
export const zNeed = z.enum(NEEDS);
export type Need = z.infer<typeof zNeed>;

export const DIETARY = ['vegetarian', 'vegan', 'no_pork', 'gluten_free', 'lactose_free', 'halal'] as const;
export const zDietary = z.enum(DIETARY);
export type Dietary = z.infer<typeof zDietary>;

/** Cursor pagination: request query. */
export const zPageQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type PageQuery = z.infer<typeof zPageQuery>;

/** Cursor pagination: response envelope. */
export const zPage = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  });
export type Page<T> = { items: T[]; nextCursor: string | null };

/** Compact public author shown on posts, comments and messages. */
export const zAuthor = z.object({
  id: zId,
  displayName: z.string(),
  avatarColor: z.string(),
  university: z.string(),
  faculty: z.string().optional(),
  verified: z.boolean(),
  photoUri: z.string().nullable().optional(),
});
export type Author = z.infer<typeof zAuthor>;

export const zGeoPoint = z.object({
  city: zCity,
  spot: z.string().max(80).optional(),
});
export type GeoPoint = z.infer<typeof zGeoPoint>;
