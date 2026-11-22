import type Ionicons from '@expo/vector-icons/Ionicons';
import { type Notification, type NotificationKind } from '@/data/schemas';
import { type NotificationPrefs } from '@/lib/prefs';

/** Which Settings toggle controls each kind. `null` = always shown (verification, system). */
export const KIND_CATEGORY: Record<NotificationKind, keyof NotificationPrefs | null | 'hidden'> = {
  food_nearby: 'nearby',
  housing_match: 'nearby',
  ride_request: 'replies',
  ride_accepted: 'replies',
  food_claimed: 'replies',
  post_liked: 'replies',
  post_commented: 'replies',
  post_claimed: 'replies',
  study_invite: 'replies',
  study_reminder: 'replies',
  message: 'messages',
  pfe_match: 'pfeDeadlines',
  pfe_status: 'pfeDeadlines',
  verification_approved: null,
  verification_rejected: null,
  system: null,
  wallet_topup: 'moneyTopUp',
  wallet_low: 'moneyLow',
  budget_alert: 'moneyBudget',
};

export function isShown(kind: NotificationKind, prefs: NotificationPrefs): boolean {
  const cat = KIND_CATEGORY[kind];
  if (cat === 'hidden') return false;
  return cat === null || prefs[cat];
}

export const KIND_ICON: Record<NotificationKind, keyof typeof Ionicons.glyphMap> = {
  food_nearby: 'restaurant',
  housing_match: 'home',
  ride_request: 'car',
  ride_accepted: 'car',
  food_claimed: 'restaurant',
  post_liked: 'heart',
  post_commented: 'chatbubble',
  post_claimed: 'hand-left',
  study_invite: 'book',
  study_reminder: 'alarm',
  message: 'chatbubbles',
  pfe_match: 'briefcase',
  pfe_status: 'briefcase',
  verification_approved: 'shield-checkmark',
  verification_rejected: 'alert-circle',
  system: 'information-circle',
  wallet_topup: 'wallet',
  wallet_low: 'wallet',
  budget_alert: 'pie-chart',
};

/** Seeded links point to the old Phase 0 routes; map every notification to a screen that exists. */
export function notificationHref(n: Notification): string {
  const link = n.link ?? '';
  if (/^\/(post|rent|pfe|messages)\//.test(link)) return link;
  switch (n.kind) {
    case 'housing_match':
      return '/rent';
    case 'pfe_match':
    case 'pfe_status':
      return '/pfe';
    case 'study_invite':
    case 'study_reminder':
      return '/study';
    case 'message':
      return '/messages';
    case 'wallet_topup':
    case 'wallet_low':
    case 'budget_alert':
      return '/money';
    default:
      return '/home';
  }
}
