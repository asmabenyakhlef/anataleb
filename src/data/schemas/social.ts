import { z } from 'zod';
import { zAuthor, zDateTime, zId, zNeed } from './common';

export const zConversation = z.object({
  id: zId,
  kind: z.enum(['direct', 'group']),
  title: z.string().optional(),
  participantIds: z.array(zId),
  postId: zId.nullable(),
  studyGroupId: zId.nullable(),
  lastMessageAt: zDateTime.nullable(),
  lastMessagePreview: z.string().nullable(),
  unreadCount: z.number().int().min(0).optional(),
  createdAt: zDateTime,
});
export type Conversation = z.infer<typeof zConversation>;

export const zMessage = z.object({
  id: zId,
  conversationId: zId,
  author: zAuthor,
  body: z.string().min(1).max(2000),
  createdAt: zDateTime,
});
export type Message = z.infer<typeof zMessage>;

export const NOTIFICATION_KINDS = [
  'ride_request',
  'ride_accepted',
  'food_claimed',
  'food_nearby',
  'housing_match',
  'pfe_match',
  'pfe_status',
  'study_invite',
  'message',
  'wallet_topup',
  'wallet_low',
  'system',
  'post_liked',
  'post_commented',
  'post_claimed',
  'verification_approved',
  'verification_rejected',
  'study_reminder',
  'budget_alert',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const zNotification = z.object({
  id: zId,
  kind: z.enum(NOTIFICATION_KINDS),
  /** Which pillar it belongs to, so the feed can be personalized by needs. */
  need: zNeed.nullable(),
  title: z.string(),
  body: z.string(),
  link: z.string().nullable(),
  /** Values for the localized template `notifications.kinds.<kind>` (e.g. a name). */
  params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  readAt: zDateTime.nullable(),
  createdAt: zDateTime,
});
export type Notification = z.infer<typeof zNotification>;

export const zReport = z.object({
  id: zId,
  reporterId: zId,
  targetType: z.enum(['post', 'comment', 'message', 'student']),
  targetId: zId,
  reason: z.enum(['spam', 'scam', 'harassment', 'inappropriate', 'unsafe', 'other']),
  note: z.string().max(500).optional(),
  status: z.enum(['open', 'reviewed', 'dismissed']),
  createdAt: zDateTime,
});
export type Report = z.infer<typeof zReport>;
