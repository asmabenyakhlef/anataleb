import { z } from 'zod';
import { PFE_FIELDS } from '../reference/tunisia';
import { zCity, zDateTime, zId, zMillimes } from './common';

export const zPfeField = z.enum(PFE_FIELDS);

export const zCompany = z.object({
  id: zId,
  name: z.string(),
  sector: z.string(),
  city: zCity,
  size: z.enum(['startup', 'sme', 'large']),
  about: z.string(),
  logoColor: z.string(),
  website: z.string().nullable(),
  /** Fictional `.example` address. */
  email: z.string().optional(),
});
export type Company = z.infer<typeof zCompany>;

export const zPfeOffer = z.object({
  id: zId,
  companyId: zId,
  company: zCompany.pick({ id: true, name: true, city: true, logoColor: true, size: true }).optional(),
  /** Reference inside the company's "PFE book", e.g. "PFE-2027-07". */
  reference: z.string(),
  title: z.string(),
  description: z.string(),
  field: zPfeField,
  stack: z.array(z.string()),
  city: zCity,
  remote: z.enum(['onsite', 'hybrid', 'remote']),
  durationMonths: z.number().int().min(2).max(8),
  seats: z.number().int().min(1).max(10),
  stipend: zMillimes.min(0),
  levels: z.array(z.enum(['licence', 'master', 'engineering'])),
  deadline: zDateTime,
  createdAt: zDateTime,
  missions: z.array(z.string()).optional(),
  requirements: z.array(z.string()).optional(),
  supervisor: z.string().optional(),
  contactEmail: z.string().optional(),
  website: z.string().nullable().optional(),
  howToApply: z.string().optional(),
});
export type PfeOffer = z.infer<typeof zPfeOffer>;

export const PFE_APPLICATION_STATUSES = ['draft', 'applied', 'interview', 'accepted', 'rejected'] as const;
export const zPfeApplicationStatus = z.enum(PFE_APPLICATION_STATUSES);

export const zPfeApplication = z.object({
  id: zId,
  offerId: zId,
  studentId: zId,
  status: zPfeApplicationStatus,
  coverLetter: z.string().max(4000),
  /** AI match score 0-100, null until computed. */
  matchScore: z.number().min(0).max(100).nullable(),
  history: z.array(z.object({ status: zPfeApplicationStatus, at: zDateTime })),
  createdAt: zDateTime,
  updatedAt: zDateTime,
});
export type PfeApplication = z.infer<typeof zPfeApplication>;
