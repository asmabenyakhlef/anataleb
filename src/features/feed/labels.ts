import type Ionicons from '@expo/vector-icons/Ionicons';
import { type TFunction } from 'i18next';
import { type Post } from '@/data/schemas';
import { cityLabel } from '@/i18n';
import { formatClock, formatDateTime } from '@/lib/time';

type Tone = 'muted' | 'gold' | 'navy' | 'success' | 'danger';

/** Formats millimes as whole dinars: 350000 → "350". */
export const dinars = (millimes: number) => String(Math.round(millimes / 1000));

export function typeTag(
  p: Post,
  t: TFunction,
): { label: string; icon: keyof typeof Ionicons.glyphMap; tone: Tone } {
  switch (p.type) {
    case 'food':
      return p.details.kind === 'giveaway'
        ? { label: t('post.types.food'), icon: 'restaurant', tone: 'gold' }
        : { label: t('post.types.foodRequest'), icon: 'restaurant-outline', tone: 'muted' };
    case 'ride':
      return p.details.kind === 'offer'
        ? { label: t('post.types.ride'), icon: 'car', tone: 'navy' }
        : { label: t('post.types.rideRequest'), icon: 'car-outline', tone: 'muted' };
    case 'housing':
      return { label: t(`rent.types.${p.details.rentalType ?? 'single_room'}`), icon: 'home', tone: 'navy' };
    case 'study':
      return { label: t('post.types.study'), icon: 'book', tone: 'muted' };
    default:
      return { label: t(`post.generalTags.${p.details.tag}`), icon: 'chatbubble-ellipses', tone: 'muted' };
  }
}

export function locationLine(p: Post, t: TFunction): string {
  const spot = (city: string, s?: string) => (s ? `${cityLabel(city)} · ${s}` : cityLabel(city));
  switch (p.type) {
    case 'ride':
      return `${spot(p.details.from.city, p.details.from.spot)} → ${cityLabel(p.details.to.city)}`;
    case 'food':
      return spot(p.details.pickup.city, p.details.pickup.spot);
    case 'housing':
      return spot(p.details.location.city, p.details.location.spot);
    case 'study':
      return p.details.placeType
        ? t(`study.places.${p.details.placeType}`)
        : (p.details.place ?? cityLabel(p.city));
    default:
      return cityLabel(p.city);
  }
}

/** "2 seats left · leaving Fri 17:30", "3 portions · ready until 21:00", "350 DT / month"… */
export function availabilityLine(p: Post, t: TFunction, lang: string): string | null {
  switch (p.type) {
    case 'ride': {
      const when = formatDateTime(p.details.departAt, lang);
      if (p.details.kind === 'request') return t('post.needsRide', { time: when });
      const left = Math.max(0, p.details.seatsTotal - p.details.seatsTaken);
      const price =
        p.details.contribution > 0
          ? t('post.contribution', { amount: dinars(p.details.contribution) })
          : t('post.free');
      return `${t('post.seatsLeft', { n: left })} · ${t('post.leaving', { time: when })} · ${price}`;
    }
    case 'food':
      return `${t('post.portions', { n: p.details.portions })} · ${t('post.readyUntil', {
        time: formatClock(p.details.availableUntil, lang),
      })}`;
    case 'housing':
      return t('rent.perMonth', { amount: dinars(p.details.rent) });
    case 'study': {
      const parts = [];
      if (p.details.when) parts.push(formatDateTime(p.details.when, lang));
      if (p.details.durationMin) parts.push(t('study.duration', { n: p.details.durationMin }));
      return parts.join(' · ') || null;
    }
    default:
      return null;
  }
}

export type ClaimState =
  | { kind: 'claim'; label: string }
  | { kind: 'leave'; label: string }
  | { kind: 'closed'; label: string }
  | null;

/** What the main action button says for this viewer. */
export function claimState(p: Post, meId: string | undefined, t: TFunction): ClaimState {
  if (p.type === 'housing' || p.type === 'general') return null;
  if (meId && p.author.id === meId) return { kind: 'closed', label: t('post.state.yours') };
  if (p.type === 'ride') {
    const mine = Boolean(meId && p.details.passengerIds?.includes(meId));
    if (mine) return { kind: 'leave', label: t('post.state.joined') };
    if (p.details.status === 'full')
      return {
        kind: 'closed',
        label: t(p.details.kind === 'offer' ? 'post.state.full' : 'post.state.taken'),
      };
    if (p.details.status !== 'open') return { kind: 'closed', label: t('post.state.done') };
    return {
      kind: 'claim',
      label: t(p.details.kind === 'offer' ? 'post.claim.ride' : 'post.claim.rideRequest'),
    };
  }
  if (p.type === 'food') {
    if (meId && p.details.claimedBy === meId) return { kind: 'leave', label: t('post.state.yourClaim') };
    if (p.details.status === 'expired') return { kind: 'closed', label: t('post.state.expired') };
    if (p.details.status !== 'available') return { kind: 'closed', label: t('post.state.claimed') };
    return {
      kind: 'claim',
      label: t(p.details.kind === 'giveaway' ? 'post.claim.food' : 'post.claim.foodRequest'),
    };
  }
  const members = p.details.memberIds ?? [];
  if (meId && members.includes(meId)) return { kind: 'leave', label: t('post.state.joined') };
  if (members.length >= (p.details.spotsTotal ?? 1)) return { kind: 'closed', label: t('post.state.full') };
  return { kind: 'claim', label: t('post.claim.study') };
}
