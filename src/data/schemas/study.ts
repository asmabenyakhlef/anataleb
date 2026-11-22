import { z } from 'zod';
import { zCity, zDateTime, zId } from './common';

export const zStudySession = z.object({
  startsAt: zDateTime,
  durationMin: z.number().int().min(15).max(480),
  place: z.string().max(80),
  online: z.boolean(),
});

export const zStudyGroup = z.object({
  id: zId,
  subject: z.string(),
  name: z.string().min(3).max(60),
  description: z.string().max(500),
  university: z.string(),
  city: zCity,
  ownerId: zId,
  memberIds: z.array(zId),
  maxMembers: z.number().int().min(2).max(50),
  visibility: z.enum(['public', 'invite']),
  nextSession: zStudySession.nullable(),
  conversationId: zId.nullable(),
  createdAt: zDateTime,
});
export type StudyGroup = z.infer<typeof zStudyGroup>;
