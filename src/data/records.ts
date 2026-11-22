/**
 * Stored shapes of the local demo database (src/data/demo-data.json).
 * Repositories turn these records into the domain types in ./schemas (e.g. a post with its author embedded).
 * Dates are ISO strings; money is integer millimes.
 */
import { type City } from './reference/tunisia';
import { type Dietary, type Lang, type Need } from './schemas/common';
import { type PostType } from './schemas/post';
import {
  type Merchant,
  type RecurringItem,
  type SavingsGoal,
  type Transaction,
  type WalletSettings,
} from './schemas/wallet';
import { type PfeApplication, type PfeOffer, type Company } from './schemas/pfe';
import { type Notification, type Report } from './schemas/social';
import { type StudyGroup } from './schemas/study';
import { type Student } from './schemas/student';
import { type Verification } from './schemas/verification';

interface Timestamps {
  createdAt: string;
  updatedAt: string;
}

export interface StudentRecord extends Timestamps {
  id: string;
  studentId: string;
  /** Payload encoded in the student card's QR code: AT1|<studentId>|<6 chars>. */
  cardCode: string;
  firstName: string;
  lastName: string;
  avatarColor: string;
  university: string;
  faculty: string;
  level: Student['level'];
  year: number;
  isFinalYear: boolean;
  field?: string;
  city: City;
  homeCity?: City;
  livesIn?: Student['livesIn'];
  hasCar: boolean;
  needs: Need[];
  dietary: Dietary[];
  monthlyBudget?: number;
  bio?: string;
  skills: string[];
  language: Lang;
  onboardingCompleted: boolean;
  verifiedAt: string | null;
  blockedIds: string[];
  savedPostIds: string[];
  /** Demo accounts are documented in the README. */
  demo: boolean;
  /** Login email (unique, lowercase). */
  email: string;
  /** sha256(`${passwordSalt}:${password}`), hex. Never the password itself. */
  passwordHash: string;
  passwordSalt: string;
  /** YYYY-MM-DD */
  birthDate: string;
  photoUri: string | null;
  /** Posts this student chose to hide from their feed. */
  hiddenPostIds: string[];
  savedOfferIds: string[];
}

export interface ParentRecord extends Timestamps {
  id: string;
  fullName: string;
  email: string;
  language: Lang;
  lowBalanceAlert: number | null;
}

export interface ParentLinkRecord extends Timestamps {
  id: string;
  parentId: string | null;
  studentId: string;
  inviteCode: string;
  status: 'pending' | 'active' | 'revoked';
  canTopUp: boolean;
  canSeeTransactions: boolean;
  expiresAt: string;
}

export type MerchantRecord = Merchant & Timestamps;

/** The balance is not stored: it is always the sum of the wallet's transactions. */
export interface WalletRecord extends Timestamps, WalletSettings {
  id: string;
  studentId: string;
  currency: 'TND';
  frozen: boolean;
}

export type TransactionRecord = Omit<Transaction, 'createdAt'> & Timestamps;
export type SavingsGoalRecord = Omit<SavingsGoal, 'createdAt'> & Timestamps;
export type RecurringItemRecord = RecurringItem & Timestamps;

export interface PostRecord extends Timestamps {
  id: string;
  authorId: string;
  type: PostType;
  title: string;
  body: string;
  city: City;
  university?: string;
  /** Validated against the zod discriminated union when read (see repositories/posts.ts). */
  details: Record<string, unknown>;
  photos: string[];
  likedBy: string[];
  commentCount: number;
  saveCount: number;
  hidden: boolean;
}

export interface CommentRecord extends Timestamps {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  hidden: boolean;
}

export interface ConversationRecord extends Timestamps {
  id: string;
  kind: 'direct' | 'group';
  title?: string;
  participantIds: string[];
  postId: string | null;
  studyGroupId: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  /** studentId -> last read date */
  readAt: Record<string, string>;
}

export interface MessageRecord extends Timestamps {
  id: string;
  conversationId: string;
  authorId: string;
  body: string;
}

export type StudyGroupRecord = Omit<StudyGroup, 'createdAt'> & Timestamps;
export type CompanyRecord = Company & Timestamps;
export type PfeOfferRecord = Omit<PfeOffer, 'company' | 'createdAt'> & Timestamps;
export type PfeApplicationRecord = Omit<PfeApplication, 'createdAt' | 'updatedAt'> & Timestamps;
export type NotificationRecord = Omit<Notification, 'createdAt'> & Timestamps & { studentId: string };
export type ReportRecord = Omit<Report, 'createdAt'> & Timestamps;
export type VerificationRecord = Verification & Timestamps;

export interface Collections {
  students: StudentRecord[];
  parents: ParentRecord[];
  parentLinks: ParentLinkRecord[];
  merchants: MerchantRecord[];
  wallets: WalletRecord[];
  transactions: TransactionRecord[];
  savingsGoals: SavingsGoalRecord[];
  recurringItems: RecurringItemRecord[];
  posts: PostRecord[];
  comments: CommentRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  studyGroups: StudyGroupRecord[];
  companies: CompanyRecord[];
  pfeOffers: PfeOfferRecord[];
  pfeApplications: PfeApplicationRecord[];
  notifications: NotificationRecord[];
  reports: ReportRecord[];
  verifications: VerificationRecord[];
}

export type CollectionName = keyof Collections;

export const COLLECTION_NAMES: CollectionName[] = [
  'students',
  'parents',
  'parentLinks',
  'merchants',
  'wallets',
  'transactions',
  'savingsGoals',
  'recurringItems',
  'posts',
  'comments',
  'conversations',
  'messages',
  'studyGroups',
  'companies',
  'pfeOffers',
  'pfeApplications',
  'notifications',
  'reports',
  'verifications',
];

export interface DemoDataset extends Collections {
  version: 1;
  /** UTC midnight the snapshot was generated for. Dates are shifted by (today - anchor) when loaded. */
  anchor: string;
}
