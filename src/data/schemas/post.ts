import { z } from 'zod';
import { zAuthor, zCity, zDateTime, zDietary, zGeoPoint, zId, zMillimes } from './common';

export const POST_TYPES = ['ride', 'food', 'housing', 'study', 'general'] as const;
export const zPostType = z.enum(POST_TYPES);
export type PostType = z.infer<typeof zPostType>;

// ---------- details per type ----------

export const RIDE_STATUSES = ['open', 'full', 'done', 'cancelled'] as const;
export const zRideDetails = z.object({
  kind: z.enum(['offer', 'request']),
  from: zGeoPoint,
  to: zGeoPoint,
  departAt: zDateTime,
  seatsTotal: z.number().int().min(1).max(8),
  seatsTaken: z.number().int().min(0).max(8),
  /** 0 = free seat. Otherwise a fuel contribution per seat. */
  contribution: zMillimes.min(0),
  vehicle: z.string().max(60).optional(),
  status: z.enum(RIDE_STATUSES),
  /** Students who took a seat ("I'm in"). */
  passengerIds: z.array(zId).optional(),
});

export const FOOD_STATUSES = ['available', 'claimed', 'collected', 'expired'] as const;
export const zFoodDetails = z.object({
  kind: z.enum(['giveaway', 'request']),
  dish: z.string().min(2).max(80),
  portions: z.number().int().min(1).max(20),
  pickup: zGeoPoint,
  availableUntil: zDateTime,
  dietary: z.array(zDietary),
  status: z.enum(FOOD_STATUSES),
  claimedBy: zId.nullable(),
});

export const RENTAL_TYPES = [
  'single_room',
  'shared_room',
  'free_bed',
  'whole_apartment',
  'need_roommates',
  'looking',
] as const;
export type RentalType = (typeof RENTAL_TYPES)[number];

export const AMENITIES = [
  'wifi',
  'furnished',
  'kitchen',
  'washing_machine',
  'heating',
  'air_conditioning',
  'balcony',
  'near_transport',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const HOUSING_STATUSES = ['open', 'taken'] as const;
export const zHousingDetails = z.object({
  kind: z.enum(['room', 'colocation', 'looking']),
  location: zGeoPoint,
  /** Monthly rent in millimes (DT/month in the UI). */
  rent: zMillimes.min(0),
  billsIncluded: z.boolean(),
  roommates: z.number().int().min(0).max(10),
  genderPreference: z.enum(['any', 'female', 'male']),
  furnished: z.boolean(),
  availableFrom: zDateTime,
  status: z.enum(HOUSING_STATUSES),
  rentalType: z.enum(RENTAL_TYPES).optional(),
  amenities: z.array(z.enum(AMENITIES)).optional(),
  /** University code the place is close to. */
  nearUniversity: z.string().optional(),
});

export const STUDY_PLACES = ['coffee_shop', 'discord', 'online_call', 'home', 'library', 'campus'] as const;
export type StudyPlace = (typeof STUDY_PLACES)[number];
export const ONLINE_PLACES: StudyPlace[] = ['discord', 'online_call'];

export const zStudyDetails = z.object({
  kind: z.enum(['partner', 'session']),
  subject: z.string().min(2).max(60),
  when: zDateTime.optional(),
  place: z.string().max(80).optional(),
  online: z.boolean(),
  topic: z.string().max(80).optional(),
  placeType: z.enum(STUDY_PLACES).optional(),
  durationMin: z.number().int().min(15).max(600).optional(),
  /** Free text like "L2", "ING1", "M1". */
  level: z.string().max(12).optional(),
  spotsTotal: z.number().int().min(1).max(20).optional(),
  memberIds: z.array(zId).optional(),
  /** Discord or Meet link, shown only after joining. */
  link: z.string().max(200).optional(),
  onlineNow: z.boolean().optional(),
});

export const zGeneralDetails = z.object({
  tag: z.enum(['question', 'tip', 'event', 'lost_found']).default('question'),
});

/** Discriminated union on `type`, each with its own typed `details`. */
export const zPostContent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ride'), details: zRideDetails }),
  z.object({ type: z.literal('food'), details: zFoodDetails }),
  z.object({ type: z.literal('housing'), details: zHousingDetails }),
  z.object({ type: z.literal('study'), details: zStudyDetails }),
  z.object({ type: z.literal('general'), details: zGeneralDetails }),
]);
export type PostContent = z.infer<typeof zPostContent>;

const zPostBase = z.object({
  id: zId,
  author: zAuthor,
  title: z.string().min(3).max(120),
  body: z.string().max(2000),
  city: zCity,
  university: z.string().optional(),
  /** Up to 4 local photo URIs. */
  photos: z.array(z.string()).max(4).optional(),
  likeCount: z.number().int().min(0).optional(),
  likedByMe: z.boolean().optional(),
  commentCount: z.number().int().min(0),
  saveCount: z.number().int().min(0),
  savedByMe: z.boolean().optional(),
  createdAt: zDateTime,
  updatedAt: zDateTime,
});

export const zPost = z.intersection(zPostBase, zPostContent);
export type Post = z.infer<typeof zPost>;
export type RidePost = Extract<Post, { type: 'ride' }>;
export type FoodPost = Extract<Post, { type: 'food' }>;
export type HousingPost = Extract<Post, { type: 'housing' }>;
export type StudyPost = Extract<Post, { type: 'study' }>;

export const POST_SORTS = ['newest', 'price_asc', 'price_desc', 'available_soon'] as const;

export const zPostFilters = z.object({
  type: zPostType.optional(),
  /** Several types at once (Home feed shows food, rides and general). */
  types: z.array(zPostType).optional(),
  city: zCity.optional(),
  university: z.string().optional(),
  from: zDateTime.optional(),
  to: zDateTime.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  q: z.string().max(80).optional(),
  authorId: zId.optional(),
  savedOnly: z.boolean().optional(),
  rentalTypes: z.array(z.enum(RENTAL_TYPES)).optional(),
  maxRoommates: z.number().int().min(0).optional(),
  availableBefore: zDateTime.optional(),
  nearUniversity: z.string().optional(),
  subject: z.string().optional(),
  placeTypes: z.array(z.enum(STUDY_PLACES)).optional(),
  mode: z.enum(['online', 'in_person']).optional(),
  /** Study: only sessions starting before this time. */
  startsBefore: zDateTime.optional(),
  sort: z.enum(POST_SORTS).optional(),
});
export type PostFilters = z.infer<typeof zPostFilters>;
export type PostSort = (typeof POST_SORTS)[number];

export const zComment = z.object({
  id: zId,
  postId: zId,
  author: zAuthor,
  body: z.string().min(1).max(1000),
  createdAt: zDateTime,
});
export type Comment = z.infer<typeof zComment>;

/** What the composer sends to the posts repository. */
export type NewPost = PostContent & {
  title: string;
  body: string;
  city: Post['city'];
  photos?: string[];
};

export const REPORT_REASONS = ['spam', 'scam', 'harassment', 'inappropriate', 'unsafe', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
