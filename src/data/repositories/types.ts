/**
 * Repository interfaces: the only way screens read and write data.
 * Today they are backed by the local demo database (./local); a remote backend can implement the same
 * interfaces later without touching screens. All methods are async for that reason.
 */
import { type StudentRecord } from '../records';
import {
  type Author,
  type Comment,
  type Conversation,
  type Me,
  type Merchant,
  type Message,
  type MoneyCategory,
  type NewPost,
  type Notification,
  type NotificationKind,
  type Page,
  type ParentLink,
  type PfeApplication,
  type PfeOffer,
  type Post,
  type PostFilters,
  type RecurringItem,
  type ReportReason,
  type SavingsGoal,
  type Student,
  type StudentUpdate,
  type StudyGroup,
  type Transaction,
  type TransactionSource,
  type Verification,
  type VerificationDocuments,
  type Wallet,
  type WalletSettings,
} from '../schemas';

export interface PageRequest {
  cursor?: string;
  limit?: number;
}

/** Fields only the app itself changes (verification, onboarding), never a form. */
export type StudentPatch = StudentUpdate &
  Partial<Pick<StudentRecord, 'onboardingCompleted' | 'verifiedAt' | 'email'>>;

export interface PublicProfile {
  author: Author;
  bio?: string;
  city: string;
  level: Student['level'];
  year: number;
  postCount: number;
  blockedByMe: boolean;
}

export interface StudentsRepository {
  getById(id: string): Promise<Student | null>;
  findByStudentId(studentId: string): Promise<Student | null>;
  findByEmail(email: string): Promise<Student | null>;
  update(id: string, patch: StudentPatch): Promise<Student>;
  /** Student + progressive profile checklist. */
  getMe(id: string): Promise<Me>;
  getProfile(id: string, viewerId?: string): Promise<PublicProfile | null>;
  block(viewerId: string, targetId: string): Promise<void>;
  unblock(viewerId: string, targetId: string): Promise<void>;
  /** Deletes the account and everything it wrote on this device. */
  remove(id: string): Promise<void>;
  /** The documented demo logins. */
  listDemoAccounts(): Promise<{ studentId: string; firstName: string; email: string }[]>;
}

export interface NewAccount {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  university: string;
  faculty: string;
  year: number;
  photoUri: string | null;
  language: Student['language'];
}

/** Credentials live apart from profiles so they never travel with a Student object. */
export interface AccountsRepository {
  getCredentials(email: string): Promise<{ studentId: string; salt: string; hash: string } | null>;
  isEmailTaken(email: string, exceptStudentId?: string): Promise<boolean>;
  createAccount(input: NewAccount): Promise<Student>;
  setPassword(studentId: string, salt: string, hash: string): Promise<void>;
}

export interface PendingVerification extends Verification {
  student: Author & { email: string; studentId: string };
}

/** Student-status checks. The local version is driven by the hidden Demo Admin screen. */
export interface VerificationRepository {
  getForStudent(studentId: string): Promise<Verification>;
  submit(studentId: string, documents: VerificationDocuments): Promise<Verification>;
  listPending(): Promise<PendingVerification[]>;
  approve(verificationId: string): Promise<void>;
  reject(verificationId: string, reason: string): Promise<void>;
  /** The student saw the approval and entered the app. */
  acknowledge(studentId: string): Promise<void>;
}

export type ClaimResult =
  { ok: true; post: Post } | { ok: false; reason: 'own_post' | 'full' | 'already' | 'closed' | 'not_found' };

export interface PostsRepository {
  list(filters: PostFilters & PageRequest, viewerId?: string): Promise<Page<Post>>;
  get(id: string, viewerId?: string): Promise<Post | null>;
  /** How many matching posts are newer than `sinceIso` (for the "New posts" pill). */
  countNewer(filters: PostFilters, sinceIso: string, viewerId?: string): Promise<number>;
  create(authorId: string, input: NewPost): Promise<Post>;
  listComments(postId: string): Promise<Comment[]>;
  addComment(postId: string, authorId: string, body: string): Promise<Comment>;
  toggleLike(postId: string, studentId: string): Promise<Post>;
  toggleSave(postId: string, studentId: string): Promise<Post>;
  /** "I'm in" (ride seat, study spot) or "I'll take it" (food). */
  claim(postId: string, studentId: string): Promise<ClaimResult>;
  /** Give the seat or spot back. */
  leave(postId: string, studentId: string): Promise<Post | null>;
  hide(postId: string, studentId: string): Promise<void>;
  report(input: {
    reporterId: string;
    targetType: 'post' | 'comment' | 'message' | 'student';
    targetId: string;
    reason: ReportReason;
    note?: string;
  }): Promise<void>;
}

export interface NewTransaction {
  type: 'income' | 'expense';
  amount: number;
  category: MoneyCategory;
  merchantId?: string | null;
  merchantName?: string | null;
  note?: string | null;
  /** ISO date; defaults to now. */
  date?: string;
  source: TransactionSource;
  parentId?: string | null;
  /** A repeated key returns the existing transaction instead of charging twice. */
  idempotencyKey?: string;
}

export interface ParentInfo {
  /** The code a parent types to link (a pending link is created on first ask). */
  inviteCode: string;
  links: { id: string; parentId: string | null; parentName: string | null; status: ParentLink['status'] }[];
}

/**
 * "My Money". The balance is always the sum of the transactions. Every change that would take the balance
 * below zero (an expense, a payment, deleting an income, a savings deposit) fails with
 * `AppError('VALIDATION', 'insufficient_funds')`.
 */
export interface WalletRepository {
  getForStudent(studentId: string): Promise<Wallet | null>;
  /** Creates the wallet of a new student (idempotent). */
  createWallet(studentId: string, settings?: Partial<WalletSettings>): Promise<Wallet>;
  updateSettings(studentId: string, patch: Partial<WalletSettings>): Promise<Wallet>;

  listTransactions(studentId: string, page?: PageRequest): Promise<Page<Transaction>>;
  /** Every transaction, newest first (selectors aggregate on the device). */
  allTransactions(studentId: string): Promise<Transaction[]>;
  addTransaction(studentId: string, input: NewTransaction): Promise<Transaction>;
  updateTransaction(
    studentId: string,
    id: string,
    patch: { category?: MoneyCategory; note?: string | null },
  ): Promise<Transaction>;
  /** Returns the deleted transaction, so the screen can offer "Undo". */
  deleteTransaction(studentId: string, id: string): Promise<Transaction>;
  restoreTransaction(studentId: string, tx: Transaction): Promise<void>;

  listMerchants(city?: string): Promise<Merchant[]>;

  listGoals(studentId: string): Promise<SavingsGoal[]>;
  createGoal(
    studentId: string,
    input: { name: string; target: number; deadline: string | null },
  ): Promise<SavingsGoal>;
  /** Positive to deposit (from the free balance), negative to withdraw. */
  moveToGoal(studentId: string, goalId: string, delta: number): Promise<SavingsGoal>;
  deleteGoal(studentId: string, goalId: string): Promise<void>;

  listRecurring(studentId: string): Promise<RecurringItem[]>;
  saveRecurring(
    studentId: string,
    item: Omit<RecurringItem, 'id' | 'studentId'> & { id?: string },
  ): Promise<RecurringItem>;
  removeRecurring(studentId: string, id: string): Promise<void>;

  getParentLink(studentId: string): Promise<ParentLink | null>;
  getParentInfo(studentId: string): Promise<ParentInfo>;
  /** Simulated parent top-up (TEST money): an income from that parent. */
  parentTopUp(studentId: string, linkId: string, amount: number): Promise<Transaction>;
}

export interface PfeOfferQuery extends PageRequest {
  level?: 'licence' | 'engineering' | 'master';
  field?: PfeOffer['field'];
  city?: PfeOffer['city'];
  stack?: string;
  /** Maximum duration in months. */
  maxDuration?: number;
  companySize?: 'startup' | 'sme' | 'large';
  q?: string;
  savedBy?: string;
  /** Hide offers past their deadline. */
  openOnly?: boolean;
}

export interface PfeRepository {
  listOffers(query?: PfeOfferQuery, viewerId?: string): Promise<Page<PfeOffer & { savedByMe?: boolean }>>;
  getOffer(id: string, viewerId?: string): Promise<(PfeOffer & { savedByMe?: boolean }) | null>;
  toggleSave(offerId: string, studentId: string): Promise<boolean>;
  listApplications(studentId: string): Promise<PfeApplication[]>;
  getApplication(offerId: string, studentId: string): Promise<PfeApplication | null>;
  apply(offerId: string, studentId: string): Promise<PfeApplication>;
  setApplicationStatus(applicationId: string, status: PfeApplication['status']): Promise<PfeApplication>;
}

export interface StudyRepository {
  listGroups(query?: { subject?: string; university?: string } & PageRequest): Promise<Page<StudyGroup>>;
  getGroup(id: string): Promise<StudyGroup | null>;
  listForStudent(studentId: string): Promise<StudyGroup[]>;
}

export interface ConversationSummary extends Conversation {
  /** The other student in a direct chat. */
  other: Author | null;
}

export interface ChatRepository {
  listConversations(studentId: string): Promise<ConversationSummary[]>;
  get(conversationId: string, viewerId: string): Promise<ConversationSummary | null>;
  getOrCreateDirect(studentId: string, otherId: string, postId?: string): Promise<Conversation>;
  listMessages(conversationId: string, page?: PageRequest): Promise<Page<Message>>;
  send(conversationId: string, authorId: string, body: string): Promise<Message>;
  markRead(conversationId: string, studentId: string): Promise<void>;
  unreadTotal(studentId: string): Promise<number>;
}

export interface NotificationsRepository {
  list(studentId: string, page?: PageRequest): Promise<Page<Notification>>;
  unreadCount(studentId: string): Promise<number>;
  markAllRead(studentId: string): Promise<void>;
  markRead(id: string): Promise<void>;
  create(input: {
    studentId: string;
    kind: NotificationKind;
    params?: Record<string, string | number>;
    link?: string | null;
  }): Promise<void>;
}

export interface Repositories {
  students: StudentsRepository;
  accounts: AccountsRepository;
  verification: VerificationRepository;
  posts: PostsRepository;
  wallet: WalletRepository;
  pfe: PfeRepository;
  study: StudyRepository;
  chat: ChatRepository;
  notifications: NotificationsRepository;
}
