/** Repositories backed by the local demo database. */
import { computeCompletion } from '@/features/profile/completion';
import { AppError } from '@/lib/errors';
import { type LocalDb } from '../db';
import { newId } from '../ids';
import {
  type CommentRecord,
  type ConversationRecord,
  type MessageRecord,
  type NotificationRecord,
  type PfeApplicationRecord,
  type PfeOfferRecord,
  type PostRecord,
  type RecurringItemRecord,
  type SavingsGoalRecord,
  type StudentRecord,
  type TransactionRecord,
  type VerificationRecord,
  type WalletRecord,
} from '../records';
import { type City, UNIVERSITIES } from '../reference/tunisia';
import {
  type NotificationKind,
  type Page,
  type PostFilters,
  type RecurringItem,
  type SavingsGoal,
  type Transaction,
  type Wallet,
  type WalletSettings,
  zPostContent,
} from '../schemas';
import { toAuthor, toConversation, toPfeOffer, toPost, toStudent } from '../serialize';
import {
  type AccountsRepository,
  type ChatRepository,
  type ClaimResult,
  type ConversationSummary,
  type NewTransaction,
  type NotificationsRepository,
  type PageRequest,
  type PfeRepository,
  type PostsRepository,
  type Repositories,
  type StudentsRepository,
  type StudyRepository,
  type VerificationRepository,
  type WalletRepository,
} from './types';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 200;
const nowIso = () => new Date().toISOString();

/** Cursor pagination over an already sorted list. The cursor is the id of the last item returned. */
export function paginate<T extends { id: string }>(sorted: T[], page: PageRequest = {}): Page<T> {
  const limit = Math.min(Math.max(page.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  let start = 0;
  if (page.cursor) {
    const i = sorted.findIndex((x) => x.id === page.cursor);
    if (i === -1) throw new AppError('VALIDATION', 'Invalid cursor');
    start = i + 1;
  }
  const items = sorted.slice(start, start + limit);
  const hasMore = start + limit < sorted.length;
  return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null };
}

/** Newest first, ties broken by id so pages are stable. */
const newestFirst = <T extends { id: string; createdAt: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

const normalizeEmail = (e: string) => e.trim().toLowerCase();

function studentOf(db: LocalDb, id: string | undefined): StudentRecord | undefined {
  return id ? db.all('students').find((s) => s.id === id) : undefined;
}

function updateStudent(db: LocalDb, id: string, fn: (s: StudentRecord) => StudentRecord) {
  db.update('students', (rows) => rows.map((s) => (s.id === id ? { ...fn(s), updatedAt: nowIso() } : s)));
}

/** Adds a notification for `studentId` (never for yourself). */
function notify(
  db: LocalDb,
  input: {
    studentId: string;
    kind: NotificationKind;
    params?: Record<string, string | number>;
    link?: string | null;
    actorId?: string;
  },
) {
  if (input.actorId && input.actorId === input.studentId) return;
  const at = nowIso();
  const record: NotificationRecord = {
    id: newId(),
    studentId: input.studentId,
    kind: input.kind,
    need: null,
    title: input.kind,
    body: '',
    link: input.link ?? null,
    params: input.params ?? {},
    readAt: null,
    createdAt: at,
    updatedAt: at,
  };
  db.update('notifications', (rows) => [record, ...rows]);
}

// ---------------------------------------------------------------------------------------------------- students

const ENGINEERING_SCHOOLS = new Set([
  'ENIT',
  'INSAT',
  'SUPCOM',
  'ENSTAB',
  'ENSI',
  'ENISO',
  'ENIM',
  'ENIS',
  'ENIG',
]);
const FINAL_YEAR = { licence: 3, master: 2, engineering: 3, medicine: 7, prep: 2, doctorate: 3 } as const;
const AVATAR_COLORS = ['#1E3349', '#526984', '#EFB057', '#3E8E6A', '#C2543F', '#7A5C99', '#2F7A8C'];

function levelForFaculty(faculty: string): StudentRecord['level'] {
  if (ENGINEERING_SCHOOLS.has(faculty)) return 'engineering';
  if (faculty.startsWith('FM')) return 'medicine';
  return 'licence';
}

function studentsRepo(db: LocalDb): StudentsRepository {
  return {
    async getById(id) {
      const r = studentOf(db, id);
      return r ? toStudent(r) : null;
    },
    async findByStudentId(studentId) {
      const sid = studentId.trim().toUpperCase();
      const r = db.all('students').find((s) => s.studentId === sid);
      return r ? toStudent(r) : null;
    },
    async findByEmail(email) {
      const e = normalizeEmail(email);
      const r = db.all('students').find((s) => s.email === e);
      return r ? toStudent(r) : null;
    },
    async update(id, patch) {
      const current = studentOf(db, id);
      if (!current) throw new AppError('NOT_FOUND', 'Student not found');
      const email = patch.email !== undefined ? normalizeEmail(patch.email) : undefined;
      if (email && db.all('students').some((s) => s.email === email && s.id !== id)) {
        throw new AppError('VALIDATION', 'email_taken');
      }
      updateStudent(db, id, (s) => {
        const next: StudentRecord = { ...s, ...patch, ...(email ? { email } : {}) } as StudentRecord;
        if (patch.year !== undefined) next.isFinalYear = patch.year >= FINAL_YEAR[next.level];
        return next;
      });
      return toStudent(studentOf(db, id)!);
    },
    async getMe(id) {
      const r = studentOf(db, id);
      if (!r) throw new AppError('UNAUTHORIZED', 'This account no longer exists');
      const student = toStudent(r);
      const hasParentLink = db.all('parentLinks').some((l) => l.studentId === id && l.status === 'active');
      const postCount = db.all('posts').filter((p) => p.authorId === id).length;
      return { student, completion: computeCompletion(student, { hasParentLink, postCount }) };
    },
    async getProfile(id, viewerId) {
      const r = studentOf(db, id);
      if (!r) return null;
      const viewer = studentOf(db, viewerId);
      return {
        author: toAuthor(r),
        bio: r.bio,
        city: r.city,
        level: r.level,
        year: r.year,
        postCount: db.all('posts').filter((p) => p.authorId === id && !p.hidden).length,
        blockedByMe: Boolean(viewer?.blockedIds.includes(id)),
      };
    },
    async block(viewerId, targetId) {
      updateStudent(db, viewerId, (s) =>
        s.blockedIds.includes(targetId) ? s : { ...s, blockedIds: [...s.blockedIds, targetId] },
      );
    },
    async unblock(viewerId, targetId) {
      updateStudent(db, viewerId, (s) => ({ ...s, blockedIds: s.blockedIds.filter((x) => x !== targetId) }));
    },
    async remove(id) {
      const postIds = new Set(
        db
          .all('posts')
          .filter((p) => p.authorId === id)
          .map((p) => p.id),
      );
      const convIds = new Set(
        db
          .all('conversations')
          .filter((c) => c.kind === 'direct' && c.participantIds.includes(id))
          .map((c) => c.id),
      );
      db.update('students', (rows) => rows.filter((s) => s.id !== id));
      db.update('posts', (rows) => rows.filter((p) => p.authorId !== id));
      db.update('comments', (rows) => rows.filter((c) => c.authorId !== id && !postIds.has(c.postId)));
      db.update('conversations', (rows) => rows.filter((c) => !convIds.has(c.id)));
      db.update('messages', (rows) =>
        rows.filter((m) => m.authorId !== id && !convIds.has(m.conversationId)),
      );
      db.update('notifications', (rows) => rows.filter((n) => n.studentId !== id));
      db.update('verifications', (rows) => rows.filter((v) => v.studentId !== id));
      db.update('pfeApplications', (rows) => rows.filter((a) => a.studentId !== id));
      const walletIds = new Set(
        db
          .all('wallets')
          .filter((w) => w.studentId === id)
          .map((w) => w.id),
      );
      db.update('wallets', (rows) => rows.filter((w) => w.studentId !== id));
      db.update('transactions', (rows) => rows.filter((t) => !walletIds.has(t.walletId)));
      db.update('parentLinks', (rows) => rows.filter((l) => l.studentId !== id));
      db.update('reports', (rows) => rows.filter((r) => r.reporterId !== id));
      db.update('savingsGoals', (rows) => rows.filter((g) => g.studentId !== id));
      db.update('recurringItems', (rows) => rows.filter((r) => r.studentId !== id));
    },
    async listDemoAccounts() {
      return db
        .all('students')
        .filter((s) => s.demo)
        .map((s) => ({ studentId: s.studentId, firstName: s.firstName, email: s.email }))
        .sort((a, b) => a.studentId.localeCompare(b.studentId));
    },
  };
}

function accountsRepo(db: LocalDb): AccountsRepository {
  return {
    async getCredentials(email) {
      const s = db.all('students').find((x) => x.email === normalizeEmail(email));
      return s ? { studentId: s.id, salt: s.passwordSalt, hash: s.passwordHash } : null;
    },
    async isEmailTaken(email, exceptStudentId) {
      const e = normalizeEmail(email);
      return db.all('students').some((s) => s.email === e && s.id !== exceptStudentId);
    },
    async createAccount(input) {
      const email = normalizeEmail(input.email);
      if (db.all('students').some((s) => s.email === email)) throw new AppError('VALIDATION', 'email_taken');
      const uni = UNIVERSITIES.find((u) => u.code === input.university);
      if (!uni || !uni.faculties.some((f) => f.code === input.faculty)) {
        throw new AppError('VALIDATION', 'invalid_university');
      }
      const level = levelForFaculty(input.faculty);
      const existing = new Set(db.all('students').map((s) => s.studentId));
      let n = 90001;
      while (existing.has(`TN26-${n}`)) n++;
      const at = nowIso();
      const id = newId();
      const record: StudentRecord = {
        id,
        studentId: `TN26-${n}`,
        cardCode: `AT1|TN26-${n}|${id.slice(-6).toUpperCase()}`,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        avatarColor: AVATAR_COLORS[n % AVATAR_COLORS.length]!,
        university: uni.code,
        faculty: input.faculty,
        level,
        year: input.year,
        isFinalYear: input.year >= FINAL_YEAR[level],
        city: uni.city as City,
        hasCar: false,
        needs: [],
        dietary: [],
        skills: [],
        language: input.language,
        onboardingCompleted: true,
        verifiedAt: null,
        blockedIds: [],
        savedPostIds: [],
        demo: false,
        email,
        passwordHash: input.passwordHash,
        passwordSalt: input.passwordSalt,
        birthDate: input.birthDate,
        photoUri: input.photoUri,
        hiddenPostIds: [],
        savedOfferIds: [],
        createdAt: at,
        updatedAt: at,
      };
      const verification: VerificationRecord = {
        id: newId(),
        studentId: id,
        status: 'unverified',
        documents: null,
        submittedAt: null,
        reviewedAt: null,
        rejectionReason: null,
        acknowledged: false,
        createdAt: at,
        updatedAt: at,
      };
      db.update('students', (rows) => [...rows, record]);
      db.update('verifications', (rows) => [...rows, verification]);
      return toStudent(record);
    },
    async setPassword(studentId, salt, hash) {
      if (!studentOf(db, studentId)) throw new AppError('NOT_FOUND', 'Student not found');
      updateStudent(db, studentId, (s) => ({ ...s, passwordSalt: salt, passwordHash: hash }));
    },
  };
}

// ------------------------------------------------------------------------------------------------ verification

function verificationRepo(db: LocalDb): VerificationRepository {
  const strip = ({ createdAt: _c, updatedAt: _u, ...v }: VerificationRecord) => v;
  const ensure = (studentId: string): VerificationRecord => {
    const found = db.all('verifications').find((v) => v.studentId === studentId);
    if (found) return found;
    if (!studentOf(db, studentId)) throw new AppError('NOT_FOUND', 'Student not found');
    const at = nowIso();
    const record: VerificationRecord = {
      id: newId(),
      studentId,
      status: 'unverified',
      documents: null,
      submittedAt: null,
      reviewedAt: null,
      rejectionReason: null,
      acknowledged: false,
      createdAt: at,
      updatedAt: at,
    };
    db.update('verifications', (rows) => [...rows, record]);
    return record;
  };
  const patch = (id: string, fn: (v: VerificationRecord) => VerificationRecord) =>
    db.update('verifications', (rows) =>
      rows.map((v) => (v.id === id ? { ...fn(v), updatedAt: nowIso() } : v)),
    );
  const byId = (id: string) => {
    const v = db.all('verifications').find((x) => x.id === id);
    if (!v) throw new AppError('NOT_FOUND', 'Verification not found');
    return v;
  };

  return {
    async getForStudent(studentId) {
      return strip(ensure(studentId));
    },
    async submit(studentId, documents) {
      const v = ensure(studentId);
      if (v.status === 'approved') throw new AppError('VALIDATION', 'already_approved');
      patch(v.id, (x) => ({
        ...x,
        status: 'pending',
        documents,
        submittedAt: nowIso(),
        reviewedAt: null,
        rejectionReason: null,
        acknowledged: false,
      }));
      return strip(byId(v.id));
    },
    async listPending() {
      return db
        .all('verifications')
        .filter((v) => v.status === 'pending')
        .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
        .flatMap((v) => {
          const s = studentOf(db, v.studentId);
          return s
            ? [{ ...strip(v), student: { ...toAuthor(s), email: s.email, studentId: s.studentId } }]
            : [];
        });
    },
    async approve(id) {
      const v = byId(id);
      const at = nowIso();
      patch(id, (x) => ({
        ...x,
        status: 'approved',
        reviewedAt: at,
        rejectionReason: null,
        acknowledged: false,
      }));
      updateStudent(db, v.studentId, (s) => ({ ...s, verifiedAt: at }));
      notify(db, { studentId: v.studentId, kind: 'verification_approved', link: '/home' });
    },
    async reject(id, reason) {
      const v = byId(id);
      const clean = reason.trim();
      if (clean.length < 3) throw new AppError('VALIDATION', 'reason_required');
      patch(id, (x) => ({ ...x, status: 'rejected', reviewedAt: nowIso(), rejectionReason: clean }));
      updateStudent(db, v.studentId, (s) => ({ ...s, verifiedAt: null }));
      notify(db, { studentId: v.studentId, kind: 'verification_rejected', params: { reason: clean } });
    },
    async acknowledge(studentId) {
      const v = ensure(studentId);
      patch(v.id, (x) => ({ ...x, acknowledged: true }));
    },
  };
}

// ------------------------------------------------------------------------------------------------------- posts

/** Price used by filters and sorting: monthly rent for housing, fuel contribution for rides. */
function priceOf(p: PostRecord): number | undefined {
  if (p.type === 'housing') return p.details.rent as number;
  if (p.type === 'ride') return p.details.contribution as number;
  return undefined;
}

function matches(
  p: PostRecord,
  f: PostFilters,
  me: StudentRecord | undefined,
  authors: Set<string>,
): boolean {
  if (p.hidden || !authors.has(p.authorId)) return false;
  if (me && (me.blockedIds.includes(p.authorId) || me.hiddenPostIds.includes(p.id))) return false;
  const types = f.types ?? (f.type ? [f.type] : undefined);
  if (types && !types.includes(p.type)) return false;
  if (f.city && p.city !== f.city) return false;
  if (f.university && p.university !== f.university) return false;
  if (f.authorId && p.authorId !== f.authorId) return false;
  if (f.savedOnly && !me?.savedPostIds.includes(p.id)) return false;
  if (f.from && p.createdAt < f.from) return false;
  if (f.to && p.createdAt > f.to) return false;
  const price = priceOf(p);
  if (f.minPrice !== undefined && (price === undefined || price < f.minPrice)) return false;
  if (f.maxPrice !== undefined && price !== undefined && price > f.maxPrice) return false;
  const d = p.details;
  if (p.type === 'housing') {
    if (f.rentalTypes?.length && !f.rentalTypes.includes(d.rentalType as never)) return false;
    if (f.maxRoommates !== undefined && (d.roommates as number) > f.maxRoommates) return false;
    if (f.availableBefore && (d.availableFrom as string) > f.availableBefore) return false;
    if (f.nearUniversity && d.nearUniversity !== f.nearUniversity) return false;
  }
  if (p.type === 'study') {
    if (f.subject && d.subject !== f.subject) return false;
    if (f.placeTypes?.length && !f.placeTypes.includes(d.placeType as never)) return false;
    if (f.mode && (f.mode === 'online') !== Boolean(d.online)) return false;
    if (f.startsBefore && d.when && (d.when as string) > f.startsBefore) return false;
  }
  if (f.q) {
    const q = f.q.trim().toLowerCase();
    const hay = `${p.title} ${p.body} ${String(d.subject ?? '')} ${String(d.topic ?? '')} ${String(d.dish ?? '')}`;
    if (q && !hay.toLowerCase().includes(q)) return false;
  }
  return true;
}

function sortPosts(rows: PostRecord[], sort: PostFilters['sort']): PostRecord[] {
  if (sort === 'price_asc' || sort === 'price_desc') {
    const dir = sort === 'price_asc' ? 1 : -1;
    return rows.sort((a, b) => dir * ((priceOf(a) ?? 0) - (priceOf(b) ?? 0)) || newestFirst(a, b));
  }
  if (sort === 'available_soon') {
    const key = (p: PostRecord) =>
      String(p.details.availableFrom ?? p.details.when ?? p.details.departAt ?? p.createdAt);
    return rows.sort((a, b) => key(a).localeCompare(key(b)) || newestFirst(a, b));
  }
  return rows.sort(newestFirst);
}

function postsRepo(db: LocalDb): PostsRepository {
  const authorOf = (id: string) => {
    const s = studentOf(db, id);
    if (!s) throw new AppError('NOT_FOUND', `Author ${id} not found`);
    return toAuthor(s);
  };
  /** Only verified students' posts are visible. */
  const visibleAuthors = () =>
    new Set(
      db
        .all('students')
        .filter((s) => s.verifiedAt)
        .map((s) => s.id),
    );
  const postOf = (id: string) => db.all('posts').find((p) => p.id === id && !p.hidden);
  const render = (p: PostRecord, viewerId?: string) =>
    toPost(p, authorOf(p.authorId), studentOf(db, viewerId));
  const patchPost = (id: string, fn: (p: PostRecord) => PostRecord) =>
    db.update('posts', (rows) => rows.map((p) => (p.id === id ? { ...fn(p), updatedAt: nowIso() } : p)));

  return {
    async list(filters, viewerId) {
      const me = studentOf(db, viewerId);
      const authors = visibleAuthors();
      const rows = sortPosts(
        db.all('posts').filter((p) => matches(p, filters, me, authors)),
        filters.sort,
      );
      const page = paginate(rows, filters);
      return { items: page.items.map((p) => render(p, viewerId)), nextCursor: page.nextCursor };
    },
    async get(id, viewerId) {
      const p = postOf(id);
      return p && studentOf(db, p.authorId) ? render(p, viewerId) : null;
    },
    async countNewer(filters, sinceIso, viewerId) {
      const me = studentOf(db, viewerId);
      const authors = visibleAuthors();
      return db
        .all('posts')
        .filter((p) => p.createdAt > sinceIso && p.authorId !== viewerId && matches(p, filters, me, authors))
        .length;
    },
    async create(authorId, input) {
      const author = studentOf(db, authorId);
      if (!author) throw new AppError('UNAUTHORIZED', 'Sign in to post');
      if (!author.verifiedAt) throw new AppError('FORBIDDEN', 'not_verified');
      const content = zPostContent.safeParse({ type: input.type, details: input.details });
      if (!content.success || input.title.trim().length < 3) {
        throw new AppError('VALIDATION', 'invalid_post', content.success ? undefined : content.error.issues);
      }
      const at = nowIso();
      const record: PostRecord = {
        id: newId(),
        authorId,
        type: input.type,
        title: input.title.trim(),
        body: input.body.trim(),
        city: input.city,
        university: author.university,
        details: content.data.details as Record<string, unknown>,
        photos: (input.photos ?? []).slice(0, 4),
        likedBy: [],
        commentCount: 0,
        saveCount: 0,
        hidden: false,
        createdAt: at,
        updatedAt: at,
      };
      db.update('posts', (rows) => [record, ...rows]);
      return render(record, authorId);
    },
    async listComments(postId) {
      return db
        .all('comments')
        .filter((c) => c.postId === postId && !c.hidden && studentOf(db, c.authorId))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => ({
          id: c.id,
          postId: c.postId,
          author: authorOf(c.authorId),
          body: c.body,
          createdAt: c.createdAt,
        }));
    },
    async addComment(postId, authorId, body) {
      const post = postOf(postId);
      const author = studentOf(db, authorId);
      if (!post) throw new AppError('NOT_FOUND', 'Post not found');
      if (!author) throw new AppError('UNAUTHORIZED', 'Sign in to comment');
      const text = body.trim();
      if (!text) throw new AppError('VALIDATION', 'empty_comment');
      const at = nowIso();
      const record: CommentRecord = {
        id: newId(),
        postId,
        authorId,
        body: text.slice(0, 1000),
        hidden: false,
        createdAt: at,
        updatedAt: at,
      };
      db.update('comments', (rows) => [...rows, record]);
      patchPost(postId, (p) => ({ ...p, commentCount: p.commentCount + 1 }));
      notify(db, {
        studentId: post.authorId,
        actorId: authorId,
        kind: 'post_commented',
        params: { name: author.firstName },
        link: `/post/${postId}`,
      });
      return { id: record.id, postId, author: toAuthor(author), body: record.body, createdAt: at };
    },
    async toggleLike(postId, studentId) {
      const post = postOf(postId);
      const me = studentOf(db, studentId);
      if (!post || !me) throw new AppError('NOT_FOUND', 'Post not found');
      const liked = post.likedBy.includes(studentId);
      patchPost(postId, (p) => ({
        ...p,
        likedBy: liked ? p.likedBy.filter((x) => x !== studentId) : [...p.likedBy, studentId],
      }));
      if (!liked) {
        notify(db, {
          studentId: post.authorId,
          actorId: studentId,
          kind: 'post_liked',
          params: { name: me.firstName },
          link: `/post/${postId}`,
        });
      }
      return render(postOf(postId)!, studentId);
    },
    async toggleSave(postId, studentId) {
      const post = postOf(postId);
      const me = studentOf(db, studentId);
      if (!post || !me) throw new AppError('NOT_FOUND', 'Post not found');
      const saved = me.savedPostIds.includes(postId);
      updateStudent(db, studentId, (s) => ({
        ...s,
        savedPostIds: saved ? s.savedPostIds.filter((x) => x !== postId) : [...s.savedPostIds, postId],
      }));
      patchPost(postId, (p) => ({ ...p, saveCount: Math.max(0, p.saveCount + (saved ? -1 : 1)) }));
      return render(postOf(postId)!, studentId);
    },
    async claim(postId, studentId): Promise<ClaimResult> {
      const post = postOf(postId);
      const me = studentOf(db, studentId);
      if (!post || !me) return { ok: false, reason: 'not_found' };
      if (post.authorId === studentId) return { ok: false, reason: 'own_post' };
      const d = post.details;
      let next: Record<string, unknown> | null = null;
      if (post.type === 'ride') {
        const passengers = (d.passengerIds as string[] | undefined) ?? [];
        if (passengers.includes(studentId)) return { ok: false, reason: 'already' };
        if (d.status !== 'open') return { ok: false, reason: d.status === 'full' ? 'full' : 'closed' };
        if (d.kind === 'request') {
          next = { ...d, passengerIds: [studentId], status: 'full' };
        } else {
          const taken = (d.seatsTaken as number) + 1;
          next = {
            ...d,
            passengerIds: [...passengers, studentId],
            seatsTaken: taken,
            status: taken >= (d.seatsTotal as number) ? 'full' : 'open',
          };
        }
      } else if (post.type === 'food') {
        if (d.claimedBy === studentId) return { ok: false, reason: 'already' };
        if (d.status !== 'available') return { ok: false, reason: 'closed' };
        next = { ...d, status: 'claimed', claimedBy: studentId };
      } else if (post.type === 'study') {
        const members = (d.memberIds as string[] | undefined) ?? [];
        if (members.includes(studentId)) return { ok: false, reason: 'already' };
        if (members.length >= ((d.spotsTotal as number | undefined) ?? 1))
          return { ok: false, reason: 'full' };
        next = { ...d, memberIds: [...members, studentId] };
      } else {
        return { ok: false, reason: 'closed' };
      }
      patchPost(postId, (p) => ({ ...p, details: next! }));
      notify(db, {
        studentId: post.authorId,
        actorId: studentId,
        kind: 'post_claimed',
        params: { name: me.firstName },
        link: `/post/${postId}`,
      });
      return { ok: true, post: render(postOf(postId)!, studentId) };
    },
    async leave(postId, studentId) {
      const post = postOf(postId);
      if (!post) return null;
      const d = post.details;
      if (post.type === 'ride') {
        const passengers = (d.passengerIds as string[] | undefined) ?? [];
        if (!passengers.includes(studentId)) return render(post, studentId);
        const rest = passengers.filter((x) => x !== studentId);
        patchPost(postId, (p) => ({
          ...p,
          details:
            d.kind === 'request'
              ? { ...d, passengerIds: [], status: 'open' }
              : {
                  ...d,
                  passengerIds: rest,
                  seatsTaken: Math.max(0, (d.seatsTaken as number) - 1),
                  status: 'open',
                },
        }));
      } else if (post.type === 'food' && d.claimedBy === studentId) {
        patchPost(postId, (p) => ({ ...p, details: { ...d, status: 'available', claimedBy: null } }));
      } else if (post.type === 'study') {
        const members = ((d.memberIds as string[] | undefined) ?? []).filter((x) => x !== studentId);
        patchPost(postId, (p) => ({ ...p, details: { ...d, memberIds: members } }));
      }
      return render(postOf(postId)!, studentId);
    },
    async hide(postId, studentId) {
      updateStudent(db, studentId, (s) =>
        s.hiddenPostIds.includes(postId) ? s : { ...s, hiddenPostIds: [...s.hiddenPostIds, postId] },
      );
    },
    async report(input) {
      const exists = db
        .all('reports')
        .some((r) => r.reporterId === input.reporterId && r.targetId === input.targetId);
      if (exists) return;
      const at = nowIso();
      db.update('reports', (rows) => [
        ...rows,
        { id: newId(), ...input, status: 'open', createdAt: at, updatedAt: at },
      ]);
    },
  };
}

// ------------------------------------------------------------------------------------------------------ wallet

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const insufficient = () => new AppError('VALIDATION', 'insufficient_funds');
const signedAmount = (t: Pick<TransactionRecord, 'type' | 'amount'>) =>
  t.type === 'income' ? t.amount : -t.amount;
const byDateDesc = (a: TransactionRecord, b: TransactionRecord) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

const DEFAULT_SETTINGS: WalletSettings = {
  budget: { monthlyTotal: 0, limits: [] },
  resetDay: 1,
  incomeDay: null,
  lowBalanceThreshold: 20_000,
  setupDone: false,
};

function walletRepo(db: LocalDb): WalletRepository {
  const walletOf = (studentId: string) => db.all('wallets').find((w) => w.studentId === studentId);
  const requireWallet = (studentId: string) => {
    const w = walletOf(studentId);
    if (!w) throw new AppError('NOT_FOUND', 'wallet_not_found');
    return w;
  };
  const txsOf = (walletId: string) => db.all('transactions').filter((t) => t.walletId === walletId);
  const balanceOf = (walletId: string) => txsOf(walletId).reduce((acc, t) => acc + signedAmount(t), 0);
  const setAsideOf = (studentId: string) =>
    db
      .all('savingsGoals')
      .filter((g) => g.studentId === studentId)
      .reduce((acc, g) => acc + g.saved, 0);
  const toWallet = (w: WalletRecord): Wallet => ({
    id: w.id,
    studentId: w.studentId,
    balance: balanceOf(w.id),
    currency: w.currency,
    budget: w.budget,
    resetDay: w.resetDay,
    incomeDay: w.incomeDay,
    lowBalanceThreshold: w.lowBalanceThreshold,
    setupDone: w.setupDone,
    frozen: w.frozen,
    updatedAt: w.updatedAt,
  });
  const toTx = ({ updatedAt: _u, ...t }: TransactionRecord): Transaction => t;
  const toGoal = ({ updatedAt: _u, ...g }: SavingsGoalRecord): SavingsGoal => g;
  const toItem = ({ createdAt: _c, updatedAt: _u, ...r }: RecurringItemRecord): RecurringItem => r;
  const touch = (walletId: string) =>
    db.update('wallets', (rows) => rows.map((w) => (w.id === walletId ? { ...w, updatedAt: nowIso() } : w)));
  const goalOf = (studentId: string, goalId: string) => {
    const g = db.all('savingsGoals').find((x) => x.id === goalId && x.studentId === studentId);
    if (!g) throw new AppError('NOT_FOUND', 'goal_not_found');
    return g;
  };
  const newInviteCode = () => {
    const taken = new Set(db.all('parentLinks').map((l) => l.inviteCode));
    for (;;) {
      let code = '';
      for (let i = 0; i < 6; i++) code += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
      if (!taken.has(code)) return code;
    }
  };

  const insert = (studentId: string, input: NewTransaction): Transaction => {
    const w = requireWallet(studentId);
    if (w.frozen) throw new AppError('FORBIDDEN', 'wallet_frozen');
    if (!Number.isInteger(input.amount) || input.amount <= 0)
      throw new AppError('VALIDATION', 'invalid_amount');
    if (input.idempotencyKey) {
      const existing = txsOf(w.id).find((t) => t.idempotencyKey === input.idempotencyKey);
      if (existing) return toTx(existing);
    }
    if (input.type === 'expense' && input.amount > balanceOf(w.id)) throw insufficient();
    const at = nowIso();
    const merchant = input.merchantId
      ? db.all('merchants').find((m) => m.id === input.merchantId)
      : undefined;
    const record: TransactionRecord = {
      id: newId(),
      walletId: w.id,
      type: input.type,
      amount: input.amount,
      category: input.category,
      merchantId: merchant?.id ?? null,
      merchantName: merchant?.name ?? input.merchantName?.trim() ?? null,
      note: input.note?.trim() || null,
      date: input.date ?? at,
      source: input.source,
      parentId: input.parentId ?? null,
      idempotencyKey: input.idempotencyKey ?? `tx-${newId()}`,
      test: true,
      createdAt: at,
      updatedAt: at,
    };
    db.update('transactions', (rows) => [...rows, record]);
    touch(w.id);
    return toTx(record);
  };

  return {
    async getForStudent(studentId) {
      const w = walletOf(studentId);
      return w ? toWallet(w) : null;
    },
    async createWallet(studentId, settings = {}) {
      const existing = walletOf(studentId);
      if (existing) return toWallet(existing);
      if (!studentOf(db, studentId)) throw new AppError('NOT_FOUND', 'student_not_found');
      const at = nowIso();
      const record: WalletRecord = {
        id: newId(),
        studentId,
        currency: 'TND',
        frozen: false,
        ...DEFAULT_SETTINGS,
        ...settings,
        createdAt: at,
        updatedAt: at,
      };
      db.update('wallets', (rows) => [...rows, record]);
      return toWallet(record);
    },
    async updateSettings(studentId, patch) {
      const w = requireWallet(studentId);
      const next: WalletRecord = { ...w, ...patch, updatedAt: nowIso() };
      db.update('wallets', (rows) => rows.map((x) => (x.id === w.id ? next : x)));
      return toWallet(next);
    },

    async listTransactions(studentId, page) {
      const w = walletOf(studentId);
      if (!w) return { items: [], nextCursor: null };
      const p = paginate(txsOf(w.id).sort(byDateDesc), page);
      return { items: p.items.map(toTx), nextCursor: p.nextCursor };
    },
    async allTransactions(studentId) {
      const w = walletOf(studentId);
      return w ? txsOf(w.id).sort(byDateDesc).map(toTx) : [];
    },
    async addTransaction(studentId, input) {
      return insert(studentId, input);
    },
    async updateTransaction(studentId, id, patch) {
      const w = requireWallet(studentId);
      const t = txsOf(w.id).find((x) => x.id === id);
      if (!t) throw new AppError('NOT_FOUND', 'transaction_not_found');
      const next: TransactionRecord = {
        ...t,
        ...(patch.category ? { category: patch.category } : {}),
        ...(patch.note !== undefined ? { note: patch.note?.trim() || null } : {}),
        updatedAt: nowIso(),
      };
      db.update('transactions', (rows) => rows.map((x) => (x.id === id ? next : x)));
      return toTx(next);
    },
    async deleteTransaction(studentId, id) {
      const w = requireWallet(studentId);
      const t = txsOf(w.id).find((x) => x.id === id);
      if (!t) throw new AppError('NOT_FOUND', 'transaction_not_found');
      if (t.type === 'income' && balanceOf(w.id) - t.amount < 0) throw insufficient();
      db.update('transactions', (rows) => rows.filter((x) => x.id !== id));
      touch(w.id);
      return toTx(t);
    },
    async restoreTransaction(studentId, tx) {
      const w = requireWallet(studentId);
      if (tx.walletId !== w.id || txsOf(w.id).some((t) => t.id === tx.id)) return;
      if (tx.type === 'expense' && tx.amount > balanceOf(w.id)) throw insufficient();
      db.update('transactions', (rows) => [...rows, { ...tx, updatedAt: nowIso() }]);
      touch(w.id);
    },

    async listMerchants(city) {
      const all = db.all('merchants');
      const local = city ? all.filter((m) => m.city === city) : all;
      return (local.length ? local : all)
        .map(({ createdAt: _c, updatedAt: _u, ...m }) => m)
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    async listGoals(studentId) {
      return db
        .all('savingsGoals')
        .filter((g) => g.studentId === studentId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(toGoal);
    },
    async createGoal(studentId, input) {
      requireWallet(studentId);
      const name = input.name.trim();
      if (!name || !Number.isInteger(input.target) || input.target <= 0)
        throw new AppError('VALIDATION', 'invalid_goal');
      const at = nowIso();
      const record: SavingsGoalRecord = {
        id: newId(),
        studentId,
        name: name.slice(0, 40),
        target: input.target,
        saved: 0,
        deadline: input.deadline,
        createdAt: at,
        updatedAt: at,
      };
      db.update('savingsGoals', (rows) => [...rows, record]);
      return toGoal(record);
    },
    async moveToGoal(studentId, goalId, delta) {
      const w = requireWallet(studentId);
      const g = goalOf(studentId, goalId);
      if (!Number.isInteger(delta) || delta === 0) throw new AppError('VALIDATION', 'invalid_amount');
      if (delta > 0 && delta > balanceOf(w.id) - setAsideOf(studentId)) throw insufficient();
      if (delta < 0 && -delta > g.saved) throw new AppError('VALIDATION', 'not_enough_saved');
      const next = { ...g, saved: g.saved + delta, updatedAt: nowIso() };
      db.update('savingsGoals', (rows) => rows.map((x) => (x.id === goalId ? next : x)));
      return toGoal(next);
    },
    async deleteGoal(studentId, goalId) {
      goalOf(studentId, goalId);
      db.update('savingsGoals', (rows) => rows.filter((x) => x.id !== goalId));
    },

    async listRecurring(studentId) {
      return db
        .all('recurringItems')
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
        .map(toItem);
    },
    async saveRecurring(studentId, item) {
      requireWallet(studentId);
      if (!Number.isInteger(item.amount) || item.amount <= 0)
        throw new AppError('VALIDATION', 'invalid_amount');
      const at = nowIso();
      const existing = item.id
        ? db.all('recurringItems').find((r) => r.id === item.id && r.studentId === studentId)
        : undefined;
      const record: RecurringItemRecord = {
        ...item,
        id: existing?.id ?? newId(),
        studentId,
        label: item.label.trim().slice(0, 40),
        createdAt: existing?.createdAt ?? at,
        updatedAt: at,
      };
      db.update('recurringItems', (rows) =>
        existing ? rows.map((r) => (r.id === record.id ? record : r)) : [...rows, record],
      );
      return toItem(record);
    },
    async removeRecurring(studentId, id) {
      db.update('recurringItems', (rows) => rows.filter((r) => !(r.id === id && r.studentId === studentId)));
    },

    async getParentLink(studentId) {
      const links = db.all('parentLinks').filter((l) => l.studentId === studentId && l.status !== 'revoked');
      const l = links.find((x) => x.status === 'active') ?? links[0];
      if (!l) return null;
      const { updatedAt: _u, ...link } = l;
      return link;
    },
    async getParentInfo(studentId) {
      let links = db.all('parentLinks').filter((l) => l.studentId === studentId && l.status !== 'revoked');
      let pending = links.find((l) => l.status === 'pending');
      if (!pending) {
        const at = nowIso();
        pending = {
          id: newId(),
          parentId: null,
          studentId,
          inviteCode: newInviteCode(),
          status: 'pending',
          canTopUp: true,
          canSeeTransactions: false,
          expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
          createdAt: at,
          updatedAt: at,
        };
        const created = pending;
        db.update('parentLinks', (rows) => [...rows, created]);
        links = [...links, created];
      }
      const parents = db.all('parents');
      return {
        inviteCode: pending.inviteCode,
        links: links
          .filter((l) => l.status === 'active')
          .map((l) => ({
            id: l.id,
            parentId: l.parentId,
            parentName: parents.find((p) => p.id === l.parentId)?.fullName ?? null,
            status: l.status,
          })),
      };
    },
    async parentTopUp(studentId, linkId, amount) {
      const link = db
        .all('parentLinks')
        .find((l) => l.id === linkId && l.studentId === studentId && l.status === 'active');
      if (!link || !link.canTopUp) throw new AppError('FORBIDDEN', 'parent_not_linked');
      const parent = db.all('parents').find((p) => p.id === link.parentId);
      const tx = insert(studentId, {
        type: 'income',
        amount,
        category: 'other',
        source: 'parent',
        parentId: link.parentId,
        merchantName: parent?.fullName ?? null,
      });
      notify(db, {
        studentId,
        kind: 'wallet_topup',
        params: { amount, name: parent?.fullName ?? '' },
        link: '/money',
      });
      return tx;
    },
  };
}

// --------------------------------------------------------------------------------------------------------- PFE

function pfeRepo(db: LocalDb): PfeRepository {
  const companyOf = (id: string) => db.all('companies').find((c) => c.id === id);
  const toOffer = (o: PfeOfferRecord, viewer?: StudentRecord) => {
    const { updatedAt: _u, ...rest } = o;
    return {
      ...toPfeOffer(rest, companyOf(o.companyId)),
      savedByMe: viewer ? viewer.savedOfferIds.includes(o.id) : undefined,
    };
  };
  const stripApp = ({ updatedAt, ...a }: PfeApplicationRecord) => ({ ...a, updatedAt });
  const patchApp = (id: string, fn: (a: PfeApplicationRecord) => PfeApplicationRecord) =>
    db.update('pfeApplications', (rows) => rows.map((a) => (a.id === id ? fn(a) : a)));

  return {
    async listOffers(query = {}, viewerId) {
      const viewer = studentOf(db, viewerId);
      const saver = studentOf(db, query.savedBy);
      const q = query.q?.trim().toLowerCase();
      const now = nowIso();
      const rows = db
        .all('pfeOffers')
        .filter((o) => {
          const c = companyOf(o.companyId);
          if (query.level && !o.levels.includes(query.level)) return false;
          if (query.field && o.field !== query.field) return false;
          if (query.city && o.city !== query.city) return false;
          if (query.stack && !o.stack.some((s) => s.toLowerCase() === query.stack!.toLowerCase()))
            return false;
          if (query.maxDuration && o.durationMonths > query.maxDuration) return false;
          if (query.companySize && c?.size !== query.companySize) return false;
          if (query.openOnly && o.deadline < now) return false;
          if (saver && !saver.savedOfferIds.includes(o.id)) return false;
          if (
            q &&
            !`${o.title} ${o.description} ${o.stack.join(' ')} ${c?.name ?? ''}`.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        })
        // Open offers first, soonest deadline first; past deadlines at the end.
        .sort(
          (a, b) =>
            Number(a.deadline < now) - Number(b.deadline < now) || a.deadline.localeCompare(b.deadline),
        );
      const page = paginate(rows, query);
      return { items: page.items.map((o) => toOffer(o, viewer)), nextCursor: page.nextCursor };
    },
    async getOffer(id, viewerId) {
      const o = db.all('pfeOffers').find((x) => x.id === id);
      return o ? toOffer(o, studentOf(db, viewerId)) : null;
    },
    async toggleSave(offerId, studentId) {
      const me = studentOf(db, studentId);
      if (!me) throw new AppError('NOT_FOUND', 'Student not found');
      const saved = me.savedOfferIds.includes(offerId);
      updateStudent(db, studentId, (s) => ({
        ...s,
        savedOfferIds: saved ? s.savedOfferIds.filter((x) => x !== offerId) : [...s.savedOfferIds, offerId],
      }));
      return !saved;
    },
    async listApplications(studentId) {
      return db
        .all('pfeApplications')
        .filter((a) => a.studentId === studentId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(stripApp);
    },
    async getApplication(offerId, studentId) {
      const a = db.all('pfeApplications').find((x) => x.offerId === offerId && x.studentId === studentId);
      return a ? stripApp(a) : null;
    },
    async apply(offerId, studentId) {
      if (!db.all('pfeOffers').some((o) => o.id === offerId))
        throw new AppError('NOT_FOUND', 'Offer not found');
      const at = nowIso();
      const existing = db
        .all('pfeApplications')
        .find((x) => x.offerId === offerId && x.studentId === studentId);
      if (existing) {
        if (existing.status === 'draft') {
          patchApp(existing.id, (a) => ({
            ...a,
            status: 'applied',
            history: [...a.history, { status: 'applied', at }],
            updatedAt: at,
          }));
        }
        return stripApp(db.all('pfeApplications').find((x) => x.id === existing.id)!);
      }
      const record: PfeApplicationRecord = {
        id: newId(),
        offerId,
        studentId,
        status: 'applied',
        coverLetter: '',
        matchScore: null,
        history: [{ status: 'applied', at }],
        createdAt: at,
        updatedAt: at,
      };
      db.update('pfeApplications', (rows) => [...rows, record]);
      return stripApp(record);
    },
    async setApplicationStatus(applicationId, status) {
      const a = db.all('pfeApplications').find((x) => x.id === applicationId);
      if (!a) throw new AppError('NOT_FOUND', 'Application not found');
      const at = nowIso();
      patchApp(applicationId, (x) => ({
        ...x,
        status,
        history: [...x.history, { status, at }],
        updatedAt: at,
      }));
      return stripApp(db.all('pfeApplications').find((x) => x.id === applicationId)!);
    },
  };
}

// ------------------------------------------------------------------------------------------------------- study

function studyRepo(db: LocalDb): StudyRepository {
  const strip = <T extends { updatedAt: string }>({ updatedAt: _u, ...rest }: T) => rest;
  return {
    async listGroups(query = {}) {
      const rows = db
        .all('studyGroups')
        .filter(
          (g) =>
            (!query.subject || g.subject === query.subject) &&
            (!query.university || g.university === query.university),
        )
        .sort(newestFirst);
      const page = paginate(rows, query);
      return { items: page.items.map(strip), nextCursor: page.nextCursor };
    },
    async getGroup(id) {
      const g = db.all('studyGroups').find((x) => x.id === id);
      return g ? strip(g) : null;
    },
    async listForStudent(studentId) {
      return db
        .all('studyGroups')
        .filter((g) => g.memberIds.includes(studentId))
        .sort(newestFirst)
        .map(strip);
    },
  };
}

// -------------------------------------------------------------------------------------------------------- chat

function chatRepo(db: LocalDb): ChatRepository {
  const unreadIn = (c: ConversationRecord, studentId: string) => {
    const readAt = c.readAt[studentId] ?? '';
    return db
      .all('messages')
      .filter((m) => m.conversationId === c.id && m.authorId !== studentId && m.createdAt > readAt).length;
  };
  const summarize = (c: ConversationRecord, viewerId: string): ConversationSummary => {
    const otherId = c.kind === 'direct' ? c.participantIds.find((x) => x !== viewerId) : undefined;
    const other = studentOf(db, otherId);
    return { ...toConversation(c, viewerId, unreadIn(c, viewerId)), other: other ? toAuthor(other) : null };
  };
  const patchConv = (id: string, fn: (c: ConversationRecord) => ConversationRecord) =>
    db.update('conversations', (rows) =>
      rows.map((c) => (c.id === id ? { ...fn(c), updatedAt: nowIso() } : c)),
    );

  return {
    async listConversations(studentId) {
      const me = studentOf(db, studentId);
      return db
        .all('conversations')
        .filter((c) => c.participantIds.includes(studentId))
        .filter((c) => !c.participantIds.some((p) => me?.blockedIds.includes(p)))
        .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt))
        .map((c) => summarize(c, studentId));
    },
    async get(conversationId, viewerId) {
      const c = db
        .all('conversations')
        .find((x) => x.id === conversationId && x.participantIds.includes(viewerId));
      return c ? summarize(c, viewerId) : null;
    },
    async getOrCreateDirect(studentId, otherId, postId) {
      if (studentId === otherId) throw new AppError('VALIDATION', 'self_chat');
      const existing = db
        .all('conversations')
        .find(
          (c) =>
            c.kind === 'direct' && c.participantIds.includes(studentId) && c.participantIds.includes(otherId),
        );
      if (existing) return toConversation(existing, studentId, unreadIn(existing, studentId));
      const at = nowIso();
      const record: ConversationRecord = {
        id: newId(),
        kind: 'direct',
        participantIds: [studentId, otherId],
        postId: postId ?? null,
        studyGroupId: null,
        lastMessageAt: null,
        lastMessagePreview: null,
        readAt: {},
        createdAt: at,
        updatedAt: at,
      };
      db.update('conversations', (rows) => [record, ...rows]);
      return toConversation(record, studentId, 0);
    },
    async listMessages(conversationId, page) {
      const rows = db
        .all('messages')
        .filter((m) => m.conversationId === conversationId && studentOf(db, m.authorId))
        .sort(newestFirst);
      const p = paginate(rows, page);
      return {
        items: p.items.map((m) => ({
          id: m.id,
          conversationId: m.conversationId,
          author: toAuthor(studentOf(db, m.authorId)!),
          body: m.body,
          createdAt: m.createdAt,
        })),
        nextCursor: p.nextCursor,
      };
    },
    async send(conversationId, authorId, body) {
      const c = db.all('conversations').find((x) => x.id === conversationId);
      const author = studentOf(db, authorId);
      if (!c || !author || !c.participantIds.includes(authorId))
        throw new AppError('NOT_FOUND', 'Conversation not found');
      const text = body.trim();
      if (!text) throw new AppError('VALIDATION', 'empty_message');
      const at = nowIso();
      const record: MessageRecord = {
        id: newId(),
        conversationId,
        authorId,
        body: text.slice(0, 2000),
        createdAt: at,
        updatedAt: at,
      };
      db.update('messages', (rows) => [...rows, record]);
      patchConv(conversationId, (x) => ({
        ...x,
        lastMessageAt: at,
        lastMessagePreview: record.body,
        readAt: { ...x.readAt, [authorId]: at },
      }));
      for (const other of c.participantIds.filter((p) => p !== authorId)) {
        notify(db, {
          studentId: other,
          actorId: authorId,
          kind: 'message',
          params: { name: author.firstName },
          link: `/messages/${conversationId}`,
        });
      }
      return { id: record.id, conversationId, author: toAuthor(author), body: record.body, createdAt: at };
    },
    async markRead(conversationId, studentId) {
      patchConv(conversationId, (x) => ({ ...x, readAt: { ...x.readAt, [studentId]: nowIso() } }));
    },
    async unreadTotal(studentId) {
      return db
        .all('conversations')
        .filter((c) => c.participantIds.includes(studentId))
        .reduce((acc, c) => acc + unreadIn(c, studentId), 0);
    },
  };
}

// ----------------------------------------------------------------------------------------------- notifications

function notificationsRepo(db: LocalDb): NotificationsRepository {
  const mine = (studentId: string) => db.all('notifications').filter((n) => n.studentId === studentId);
  return {
    async list(studentId, page) {
      const p = paginate(mine(studentId).sort(newestFirst), page);
      return {
        items: p.items.map(({ studentId: _s, updatedAt: _u, ...n }) => n),
        nextCursor: p.nextCursor,
      };
    },
    async unreadCount(studentId) {
      return mine(studentId).filter((n) => !n.readAt).length;
    },
    async markAllRead(studentId) {
      const now = nowIso();
      db.update('notifications', (rows) =>
        rows.map((n) => (n.studentId === studentId && !n.readAt ? { ...n, readAt: now, updatedAt: now } : n)),
      );
    },
    async markRead(id) {
      const now = nowIso();
      db.update('notifications', (rows) =>
        rows.map((n) => (n.id === id && !n.readAt ? { ...n, readAt: now, updatedAt: now } : n)),
      );
    },
    async create(input) {
      notify(db, input);
    },
  };
}

export function createLocalRepositories(db: LocalDb): Repositories {
  return {
    students: studentsRepo(db),
    accounts: accountsRepo(db),
    verification: verificationRepo(db),
    posts: postsRepo(db),
    wallet: walletRepo(db),
    pfe: pfeRepo(db),
    study: studyRepo(db),
    chat: chatRepo(db),
    notifications: notificationsRepo(db),
  };
}
