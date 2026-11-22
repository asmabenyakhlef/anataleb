/**
 * Deterministic demo-data generator (dev tool, not shipped in the app).
 *
 * Every random choice comes from one Faker instance seeded with SEED, so ids and content are identical on
 * every run. Dates are offsets from ANCHOR; the app shifts them to "today" when it loads the dataset
 * (src/data/db.ts), so rides, deadlines and expiries always look fresh in a demo.
 *
 * Output: src/data/demo-data.json (committed). Regenerate with `npm run data:generate`.
 * The call order of Faker must not change, or every id and record changes with it.
 */
import { Faker, en } from '@faker-js/faker';
import { CITY_SPOTS, STUDY_SUBJECTS, UNIVERSITIES, type City } from '@/data/reference/tunisia';
import { NEEDS, type Need } from '@/data/schemas';
import { type DemoDataset } from '@/data/records';
import * as D from './data';
import { type MerchantCategory } from './data';
import { DEMO_STUDENTS } from './demo';
import { enrichDemoData } from './enrich';
import { addMoneyData } from './money';

export const SEED = 2026;
/** Fixed snapshot date, so the committed JSON is reproducible. */
export const ANCHOR = '2026-11-22T00:00:00.000Z';
const DAY = 86_400_000;
const HOUR = 3_600_000;

export const SEED_SIZES = {
  students: 150,
  parents: 40,
  rides: 70,
  food: 50,
  housing: 50,
  study: 30,
  general: 20,
  comments: 350,
  directConversations: 40,
  studyGroups: 24,
  pfeOffers: 70,
  pfeApplications: 40,
  reports: 6,
} as const;

type Doc = Record<string, unknown> & { id: string };

interface SeedStudent extends Doc {
  studentId: string;
  firstName: string;
  lastName: string;
  university: string;
  faculty: string;
  level: string;
  year: number;
  isFinalYear: boolean;
  city: City;
  homeCity?: City;
  hasCar: boolean;
  needs: Need[];
  skills: string[];
  demo: boolean;
  savedPostIds: string[];
  verifiedAt: Date | null;
}

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PARENT_FIRST_NAMES = [
  'Mounir',
  'Habib',
  'Sonia',
  'Leila',
  'Hichem',
  'Naima',
  'Kamel',
  'Samia',
  'Faouzi',
  'Monia',
];

const LEVEL_BY_FACULTY: Record<string, ('licence' | 'master' | 'engineering' | 'medicine')[]> = {
  FST: ['licence', 'master'],
  ENIT: ['engineering'],
  FSEGT: ['licence', 'master'],
  FMT: ['medicine'],
  INSAT: ['engineering'],
  SUPCOM: ['engineering'],
  ENSTAB: ['engineering'],
  IHEC: ['licence', 'master'],
  ENSI: ['engineering'],
  ISAMM: ['licence', 'master'],
  ESEN: ['licence', 'master'],
  ENISO: ['engineering'],
  ISITCOM: ['licence', 'master'],
  IHECS: ['licence', 'master'],
  FMS: ['medicine'],
  ENIM: ['engineering'],
  FSM: ['licence', 'master'],
  ISIMM: ['licence', 'master'],
  ENIS: ['engineering'],
  FSS: ['licence', 'master'],
  FSEGS: ['licence', 'master'],
  ISIMS: ['licence', 'master'],
  ISIGK: ['licence', 'master'],
  ENIG: ['engineering'],
  ISIMG: ['licence', 'master'],
};
const FINAL_YEAR = { licence: 3, master: 2, engineering: 3, medicine: 7 } as const;

/** Phase 0 dataset. Unchanged so every original id and record stays identical; see enrich.ts for later fields. */
function buildBaseData(anchorIso: string): DemoDataset {
  const anchor = new Date(anchorIso);
  const f = new Faker({ locale: [en] });
  f.seed(SEED);

  const oid = () => f.database.mongodbObjectId();
  const int = (min: number, max: number) => f.number.int({ min, max });
  const pick = <T>(arr: readonly T[]): T => f.helpers.arrayElement(arr);
  const some = <T>(arr: readonly T[], min: number, max: number): T[] =>
    f.helpers.arrayElements(arr, { min, max });
  const chance = (p: number) => f.datatype.boolean({ probability: p });
  /** Date at anchor + days + hours. */
  const at = (days: number, hours = 12, minutes = 0) =>
    new Date(anchor.getTime() + days * DAY + hours * HOUR + minutes * 60_000);
  const before = (d: Date, max: Date) => (d.getTime() > max.getTime() ? max : d);
  const spot = (city: City) => {
    const spots = CITY_SPOTS[city];
    return spots ? pick(spots) : `Centre ${city}`;
  };
  const usedCodes = new Set<string>(
    DEMO_STUDENTS.flatMap((d) => (d.parentLink ? [d.parentLink.inviteCode] : [])),
  );
  const inviteCode = () => {
    let c: string;
    do c = f.string.fromCharacters(INVITE_ALPHABET, 6);
    while (usedCodes.has(c));
    usedCodes.add(c);
    return c;
  };
  const nowish = at(0, 9);

  // ---------- students ----------
  const students: SeedStudent[] = [];

  for (const d of DEMO_STUDENTS) {
    const createdAt = at(-int(20, 120), int(8, 20));
    students.push({
      id: oid(),
      studentId: d.studentId,
      cardCode: `AT1|${d.studentId}|${f.string.alphanumeric({ length: 6, casing: 'upper' })}`,
      firstName: d.firstName,
      lastName: d.lastName,
      avatarColor: pick(D.AVATAR_COLORS),
      university: d.university,
      faculty: d.faculty,
      level: d.level,
      year: d.year,
      isFinalYear: d.isFinalYear,
      field: d.field,
      city: d.city,
      homeCity: d.homeCity,
      livesIn: d.livesIn,
      hasCar: d.hasCar,
      needs: d.needs,
      dietary: d.dietary,
      monthlyBudget: d.monthlyBudget,
      bio: d.bio,
      skills: d.skills,
      language: 'ar',
      onboardingCompleted: d.onboardingCompleted,
      verifiedAt: d.verified ? createdAt : null,
      blockedIds: [],
      savedPostIds: [],
      demo: true,
      createdAt,
      updatedAt: createdAt,
    });
  }

  for (let i = 0; i < SEED_SIZES.students; i++) {
    const uni = pick(UNIVERSITIES);
    const fac = pick(uni.faculties);
    const level = pick(LEVEL_BY_FACULTY[fac.code] ?? (['licence'] as const));
    const year = int(1, FINAL_YEAR[level]);
    const isFinalYear = year === FINAL_YEAR[level];
    const homeCity = chance(0.7) ? pick(D.RIDE_ROUTES.flat().filter((c) => c !== uni.city)) : uni.city;
    let needs = some(NEEDS, 1, 4).filter((n) => n !== 'pfe' || isFinalYear);
    if (needs.length === 0) needs = ['study'];
    const createdAt = at(-int(5, 300), int(8, 22));
    const enrolled = 26 - Math.min(year, 9) + 1;
    students.push({
      id: oid(),
      studentId: `TN${String(enrolled).padStart(2, '0')}-${String(10001 + i)}`,
      cardCode: `AT1|TN-${i}|${f.string.alphanumeric({ length: 6, casing: 'upper' })}`,
      firstName: pick(D.FIRST_NAMES),
      lastName: pick(D.LAST_NAMES),
      avatarColor: pick(D.AVATAR_COLORS),
      university: uni.code,
      faculty: fac.code,
      level,
      year,
      isFinalYear,
      city: uni.city,
      homeCity,
      livesIn: homeCity === uni.city ? 'family' : pick(['foyer', 'shared_house', 'studio'] as const),
      hasCar: chance(0.18),
      needs,
      dietary: chance(0.3) ? some(['vegetarian', 'no_pork', 'halal', 'lactose_free'] as const, 1, 2) : [],
      monthlyBudget: chance(0.6) ? int(12, 45) * 10_000 : undefined,
      bio: undefined,
      skills: chance(0.5)
        ? some(['React', 'Python', 'Java', 'Figma', 'Excel', 'Node.js', 'Flutter', 'SQL'], 1, 3)
        : [],
      language: pick(['ar', 'ar', 'fr', 'en'] as const),
      onboardingCompleted: chance(0.85),
      verifiedAt: createdAt,
      blockedIds: [],
      savedPostIds: [],
      demo: false,
      createdAt,
      updatedAt: createdAt,
    });
  }
  // Fix up card codes for generated students now that student ids exist.
  for (const s of students)
    if (!s.demo) s.cardCode = `AT1|${s.studentId}|${String(s.cardCode).split('|')[2]}`;

  const demo = (sid: string) => students.find((s) => s.studentId === sid)!;
  const amine = demo('TN24-00001');
  const skander = demo('TN24-00003');
  const regular = students.filter((s) => !s.demo);
  const verified = students.filter((s) => s.verifiedAt);
  const otherThan = (id: string) => pick(verified.filter((s) => s.id !== id));

  // ---------- parents + links ----------
  const parents: Doc[] = [];
  const parentLinks: Doc[] = [];
  const parentOf = new Map<string, string>();

  const addParent = (child: SeedStudent, fullName: string) => {
    const id = oid();
    const slug = fullName.toLowerCase().replace(/[^a-z]+/g, '.');
    parents.push({
      id,
      fullName,
      email: `${slug}.${parents.length + 1}@example.com`,
      language: 'ar',
      lowBalanceAlert: chance(0.5) ? 10_000 : null,
      createdAt: at(-int(10, 60)),
      updatedAt: at(-1),
    });
    parentOf.set(child.id, id);
    return id;
  };

  for (const d of DEMO_STUDENTS) {
    if (!d.parentLink) continue;
    const child = demo(d.studentId);
    const parentId =
      d.parentLink.status === 'active' ? addParent(child, d.parentLink.parentName ?? 'Parent') : null;
    parentLinks.push({
      id: oid(),
      parentId,
      studentId: child.id,
      inviteCode: d.parentLink.inviteCode,
      status: d.parentLink.status,
      canTopUp: true,
      canSeeTransactions: true,
      expiresAt: d.parentLink.status === 'active' ? at(365) : at(7),
      createdAt: at(-int(3, 30)),
      updatedAt: at(-1),
    });
  }
  for (const child of some(
    regular.filter((s) => s.needs.includes('wallet')),
    SEED_SIZES.parents,
    SEED_SIZES.parents,
  )) {
    const parentId = addParent(child, `${pick(PARENT_FIRST_NAMES)} ${child.lastName}`);
    parentLinks.push({
      id: oid(),
      parentId,
      studentId: child.id,
      inviteCode: inviteCode(),
      status: 'active',
      canTopUp: true,
      canSeeTransactions: chance(0.8),
      expiresAt: at(365),
      createdAt: at(-int(5, 90)),
      updatedAt: at(-1),
    });
  }
  // Ensure the lowBalanceAlert story works for Nour's parent.
  const nourParent = parents.find((p) => p.fullName === 'Leila Ayari');
  if (nourParent) nourParent.lowBalanceAlert = 10_000;

  // ---------- merchants ----------
  const merchants: Doc[] = D.MERCHANTS.map((m, i) => ({
    id: oid(),
    ...m,
    terminalCode: `TRM-${101 + i}`,
    createdAt: at(-200),
    updatedAt: at(-200),
  }));

  // ---------- wallets + transactions ----------
  const wallets: Doc[] = [];
  const transactions: Doc[] = [];
  let txCounter = 0;
  const demoBalance = new Map(DEMO_STUDENTS.map((d) => [d.studentId, d.walletBalance]));

  for (const s of students) {
    const walletId = oid();
    const parentId = parentOf.get(s.id) ?? null;
    const wantsWallet = s.needs.includes('wallet');
    const localMerchants = merchants.filter((m) => m.city === s.city);
    const pool = localMerchants.length > 0 ? localMerchants : merchants;
    let balance = 0;
    const history: Doc[] = [];

    const push = (kind: 'topup' | 'payment', amount: number, when: Date, m?: Doc) => {
      balance += amount;
      history.push({
        id: oid(),
        walletId,
        kind,
        amount,
        balanceAfter: balance,
        category: m ? (m.category as MerchantCategory) : null,
        merchantId: m ? m.id : null,
        merchantName: m ? (m.name as string) : null,
        parentId: kind === 'topup' ? parentId : null,
        idempotencyKey: `seed-tx-${++txCounter}`,
        test: true,
        createdAt: when,
        updatedAt: when,
      });
    };

    const events = s.demo ? (s.studentId === 'TN24-00002' ? 0 : 40) : wantsWallet ? int(6, 18) : 0;
    if (events > 0) {
      let t = at(-45, 10).getTime();
      push('topup', int(5, 15) * 10_000, new Date(t));
      for (let k = 0; k < events; k++) {
        t += int(6, 26) * HOUR;
        if (t > nowish.getTime()) break;
        const m = pick(pool);
        const [lo, hi] = D.SPEND_RANGES[m.category as MerchantCategory];
        const cost = Math.round(int(lo, hi) / 100) * 100;
        if (cost > balance || chance(0.08)) push('topup', int(3, 10) * 10_000, new Date(t - HOUR));
        push('payment', -cost, new Date(t), m);
      }
    }

    // Demo accounts land on an exact, story-friendly balance.
    const target = demoBalance.get(s.studentId);
    if (target !== undefined && events > 0) {
      const diff = target - balance;
      if (diff > 0) push('topup', diff, at(-1, 18));
      else if (diff < 0) {
        const m = merchants.find((x) => x.category === 'grocery' && x.city === s.city) ?? pick(pool);
        push('payment', diff, at(-1, 19), m);
      }
    }

    transactions.push(...history);
    wallets.push({
      id: walletId,
      studentId: s.id,
      balance,
      currency: 'TND',
      budgets: wantsWallet
        ? [
            { category: 'canteen', monthlyLimit: 20_000 },
            { category: 'cafe', monthlyLimit: int(3, 6) * 10_000 },
            { category: 'print_shop', monthlyLimit: 15_000 },
          ]
        : [],
      frozen: false,
      createdAt: s.createdAt,
      updatedAt: history.at(-1)?.createdAt ?? s.createdAt,
    });
  }

  // ---------- posts ----------
  const posts: Doc[] = [];
  const authorsWithCar = verified.filter((s) => s.hasCar);

  const basePost = (author: SeedStudent, type: string, createdAt: Date) => ({
    id: oid(),
    authorId: author.id,
    type,
    university: author.university,
    commentCount: 0,
    saveCount: int(0, 12),
    hidden: false,
    createdAt,
    updatedAt: createdAt,
  });

  for (let i = 0; i < SEED_SIZES.rides; i++) {
    const offer = i < 6 || chance(0.75);
    const author = i < 6 ? skander : offer ? pick(authorsWithCar) : pick(verified);
    let [a, b] = pick(D.RIDE_ROUTES);
    if (i < 6) [a, b] = i % 2 === 0 ? (['Monastir', 'Tunis'] as const) : (['Tunis', 'Monastir'] as const);
    else if (chance(0.5)) [a, b] = [b, a];
    const departAt = at(int(-6, 10), int(6, 20), pick([0, 15, 30, 45]));
    const createdAt = before(new Date(departAt.getTime() - int(1, 4) * DAY), at(-1, 22));
    const seatsTotal = offer ? int(1, 4) : 1;
    const seatsTaken = offer ? int(0, seatsTotal) : 0;
    const past = departAt.getTime() < nowish.getTime();
    posts.push({
      ...basePost(author, 'ride', createdAt),
      title: offer ? `${a} → ${b}` : `${a} → ${b} ?`,
      body: offer ? pick(D.RIDE_NOTES) : pick(D.RIDE_REQUEST_NOTES),
      city: a,
      details: {
        kind: offer ? 'offer' : 'request',
        from: { city: a, spot: spot(a) },
        to: { city: b, spot: spot(b) },
        departAt,
        seatsTotal,
        seatsTaken,
        contribution: chance(0.6) ? 0 : int(3, 10) * 1000,
        vehicle: offer ? pick(D.VEHICLES) : undefined,
        status: past ? 'done' : seatsTaken >= seatsTotal && offer ? 'full' : 'open',
      },
    });
  }

  for (let i = 0; i < SEED_SIZES.food; i++) {
    const giveaway = chance(0.85);
    const author = i === 0 ? amine : pick(verified);
    const dish = pick(D.DISHES);
    const createdAt = at(-int(0, 5), int(11, 22));
    const availableUntil = new Date(createdAt.getTime() + int(3, 30) * HOUR);
    const portions = giveaway ? int(1, 6) : 1;
    const expired = availableUntil.getTime() < nowish.getTime();
    const status = expired ? pick(['collected', 'expired'] as const) : chance(0.2) ? 'claimed' : 'available';
    posts.push({
      ...basePost(author, 'food', before(createdAt, at(0, 8))),
      title: giveaway
        ? chance(0.5)
          ? `${dish.ar} زايدة 🍲`
          : `Extra ${dish.dish} (${portions} portions)`
        : 'شكون عندو ماكلة زايدة؟',
      body: giveaway ? pick(D.FOOD_NOTES) : pick(D.FOOD_REQUEST_NOTES),
      city: author.city,
      details: {
        kind: giveaway ? 'giveaway' : 'request',
        dish: giveaway ? dish.dish : 'Anything',
        portions,
        pickup: { city: author.city, spot: spot(author.city) },
        availableUntil,
        dietary: chance(0.3) ? ['vegetarian'] : [],
        status,
        claimedBy: status === 'claimed' || status === 'collected' ? otherThan(author.id).id : null,
      },
    });
  }

  for (let i = 0; i < SEED_SIZES.housing; i++) {
    const kind = i === 0 ? 'looking' : pick(['room', 'room', 'colocation', 'colocation', 'looking'] as const);
    const author = i === 0 ? demo('TN24-00005') : pick(verified);
    const city =
      kind === 'looking'
        ? author.city
        : pick(['Tunis', 'Ariana', 'Sousse', 'Monastir', 'Sfax', 'Manouba'] as const);
    const roommates = kind === 'room' ? int(0, 1) : kind === 'colocation' ? int(1, 4) : 0;
    const where = spot(city);
    posts.push({
      ...basePost(author, 'housing', at(-int(0, 14), int(8, 23))),
      title:
        kind === 'looking'
          ? `نلوّج على بلاصة في ${city}`
          : kind === 'room'
            ? `Chambre meublée, ${where}`
            : `Colocation ${city}, ${roommates + 1} students`,
      body: pick(D.HOUSING_NOTES),
      city,
      details: {
        kind,
        location: { city, spot: where },
        rent: int(12, 45) * 10_000,
        billsIncluded: chance(0.4),
        roommates,
        genderPreference: pick(['any', 'female', 'male'] as const),
        furnished: chance(0.7),
        availableFrom: at(int(0, 40)),
        status: chance(0.85) ? 'open' : 'taken',
      },
    });
  }

  for (let i = 0; i < SEED_SIZES.study; i++) {
    const author = i === 0 ? amine : pick(verified);
    const online = chance(0.35);
    posts.push({
      ...basePost(author, 'study', at(-int(0, 7), int(9, 23))),
      title: `${pick(STUDY_SUBJECTS)}: ${pick(['study partner?', 'شكون يقرا معايا؟', 'révision ensemble'])}`,
      body: pick(D.STUDY_NOTES),
      city: author.city,
      details: {
        kind: chance(0.5) ? 'partner' : 'session',
        subject: pick(STUDY_SUBJECTS),
        when: at(int(0, 6), int(14, 21)),
        place: online ? 'Google Meet' : `Bibliothèque ${author.faculty}`,
        online,
      },
    });
  }

  for (let i = 0; i < SEED_SIZES.general; i++) {
    const author = pick(verified);
    const g = pick(D.GENERAL_POSTS);
    posts.push({
      ...basePost(author, 'general', at(-int(0, 10), int(8, 23))),
      title: g.title,
      body: g.body,
      city: author.city,
      details: { tag: g.tag },
    });
  }

  // Amine saves a few rides home and rooms.
  amine.savedPostIds = some(
    posts.filter((p) => p.type === 'ride' || p.type === 'housing'),
    5,
    5,
  ).map((p) => p.id);

  // ---------- comments ----------
  const comments: Doc[] = [];
  for (let i = 0; i < SEED_SIZES.comments; i++) {
    const post = pick(posts);
    const createdAt = before(new Date((post.createdAt as Date).getTime() + int(1, 30) * HOUR), at(0, 8));
    comments.push({
      id: oid(),
      postId: post.id,
      authorId: otherThan(post.authorId as string).id,
      body: pick(D.COMMENTS),
      hidden: false,
      createdAt,
      updatedAt: createdAt,
    });
    post.commentCount = (post.commentCount as number) + 1;
  }

  // ---------- conversations + messages ----------
  const conversations: Doc[] = [];
  const messages: Doc[] = [];

  const fillConversation = (conv: Doc, members: string[], count: number, start: Date, unreadFor?: string) => {
    let t = start.getTime();
    let last: Doc | undefined;
    for (let k = 0; k < count; k++) {
      t += int(2, 180) * 60_000;
      if (t > nowish.getTime()) break;
      last = {
        id: oid(),
        conversationId: conv.id,
        authorId: members[k % members.length],
        body: pick(D.CHAT_LINES),
        createdAt: new Date(t),
        updatedAt: new Date(t),
      };
      messages.push(last);
    }
    conv.lastMessageAt = last?.createdAt ?? null;
    conv.lastMessagePreview = last ? (last.body as string) : null;
    const readAt: Record<string, Date> = {};
    for (const m of members) {
      if (last && !(unreadFor && m === unreadFor)) readAt[m] = last.createdAt as Date;
      else if (last) readAt[m] = start;
    }
    conv.readAt = readAt;
  };

  const tradable = posts.filter((p) => ['ride', 'food', 'housing'].includes(p.type as string));
  for (let i = 0; i < SEED_SIZES.directConversations; i++) {
    const post = pick(tradable);
    const owner = post.authorId as string;
    const other = i < 6 && owner !== amine.id ? amine.id : otherThan(owner).id;
    const createdAt = before(new Date((post.createdAt as Date).getTime() + int(1, 12) * HOUR), at(0, 7));
    const conv: Doc = {
      id: oid(),
      kind: 'direct',
      participantIds: [other, owner],
      postId: post.id,
      studyGroupId: null,
      createdAt,
      updatedAt: createdAt,
    };
    fillConversation(conv, [other, owner], int(3, 10), createdAt, i < 2 ? amine.id : undefined);
    conversations.push(conv);
  }

  // ---------- study groups ----------
  const studyGroups: Doc[] = [];
  for (let i = 0; i < SEED_SIZES.studyGroups; i++) {
    const withAmine = i < 3;
    const uni = withAmine ? UNIVERSITIES.find((u) => u.code === 'US')! : pick(UNIVERSITIES);
    const local = verified.filter((s) => s.university === uni.code);
    const owner = withAmine && i === 0 ? amine : local.length > 0 ? pick(local) : pick(verified);
    const subject = withAmine
      ? pick(['Algorithms', 'Machine Learning', 'Web Development'] as const)
      : pick(STUDY_SUBJECTS);
    const others = some(local.length > 3 ? local : verified, 2, 6).filter((s) => s.id !== owner.id);
    const memberIds = [owner.id, ...others.map((s) => s.id)];
    if (withAmine && !memberIds.includes(amine.id)) memberIds.push(amine.id);
    const createdAt = at(-int(3, 40), int(9, 22));
    const groupId = oid();
    const conv: Doc = {
      id: oid(),
      kind: 'group',
      title: `${subject} · ${uni.code}`,
      participantIds: memberIds,
      postId: null,
      studyGroupId: groupId,
      createdAt,
      updatedAt: createdAt,
    };
    fillConversation(
      conv,
      memberIds,
      int(6, 15),
      at(-int(1, 3), 10),
      withAmine && i === 1 ? amine.id : undefined,
    );
    conversations.push(conv);
    const online = chance(0.3);
    studyGroups.push({
      id: groupId,
      subject,
      name: `${subject} ${pick(['squad', 'crew', 'révisions', 'جماعة'])}`,
      description: pick(D.STUDY_NOTES),
      university: uni.code,
      city: uni.city,
      ownerId: owner.id,
      memberIds,
      maxMembers: pick([6, 8, 10, 12]),
      visibility: chance(0.85) ? 'public' : 'invite',
      nextSession: chance(0.8)
        ? {
            startsAt: at(int(0, 6), int(14, 20)),
            durationMin: pick([60, 90, 120]),
            place: online ? 'Google Meet' : 'Bibliothèque centrale',
            online,
          }
        : null,
      conversationId: conv.id,
      createdAt,
      updatedAt: createdAt,
    });
  }

  // ---------- companies + PFE ----------
  const companies: Doc[] = D.COMPANIES.map((c) => ({
    id: oid(),
    ...c,
    about: `${c.name} is a fictional ${c.size === 'startup' ? 'startup' : c.size === 'sme' ? 'company' : 'group'} in ${c.city} working in ${c.sector.toLowerCase()}. It hosts PFE interns every year.`,
    logoColor: pick(D.AVATAR_COLORS),
    website: null,
    createdAt: at(-300),
    updatedAt: at(-300),
  }));

  const pfeOffers: Doc[] = [];
  for (let i = 0; i < SEED_SIZES.pfeOffers; i++) {
    const company = pick(companies);
    const topic = pick(D.PFE_TOPICS);
    const stack = [
      ...new Set([...topic.stack, ...(chance(0.4) ? [pick(['Git', 'CI/CD', 'Agile', 'TypeScript'])] : [])]),
    ];
    pfeOffers.push({
      id: oid(),
      companyId: company.id,
      reference: `PFE-2027-${String(i + 1).padStart(2, '0')}`,
      title: topic.title,
      description: `${company.name} is looking for a final-year student to work on: ${topic.title.toLowerCase()}. You will join a small team, ship to production and present your work at the end of the internship. Stack: ${stack.join(', ')}.`,
      field: topic.field,
      stack,
      city: company.city,
      remote: pick(['onsite', 'onsite', 'hybrid', 'remote'] as const),
      durationMonths: pick([4, 4, 5, 6]),
      seats: int(1, 3),
      stipend: chance(0.6) ? int(3, 8) * 100_000 : 0,
      levels: ['business_finance', 'marketing'].includes(topic.field)
        ? ['licence', 'master']
        : ['engineering', 'master'],
      deadline: at(int(10, 90), 23, 59),
      createdAt: at(-int(1, 40)),
      updatedAt: at(-1),
    });
  }

  const pfeApplications: Doc[] = [];
  const appliedPairs = new Set<string>();
  const addApplication = (student: SeedStudent, offer: Doc, status: string) => {
    const key = `${student.id}-${offer.id}`;
    if (appliedPairs.has(key)) return;
    appliedPairs.add(key);
    const created = at(-int(5, 30), int(9, 22));
    const flow = ['draft', 'applied', 'interview', 'accepted'];
    const history = [];
    let t = created.getTime();
    for (const st of status === 'rejected'
      ? ['draft', 'applied', 'rejected']
      : flow.slice(0, flow.indexOf(status) + 1)) {
      history.push({ status: st, at: new Date(t) });
      t += int(1, 6) * DAY;
    }
    const updatedAt = before(history.at(-1)!.at, at(0, 8));
    pfeApplications.push({
      id: oid(),
      offerId: offer.id,
      studentId: student.id,
      status,
      coverLetter:
        status === 'draft'
          ? ''
          : `Dear ${offer.reference} team, I am a final-year student and I would love to join you.`,
      matchScore: int(48, 96),
      history,
      createdAt: created,
      updatedAt,
    });
  };
  const softwareOffers = pfeOffers.filter((o) => ['software', 'data_ai'].includes(o.field as string));
  ['applied', 'interview', 'rejected', 'draft'].forEach((st, k) =>
    addApplication(amine, softwareOffers[k]!, st),
  );
  const finalYears = verified.filter((s) => s.isFinalYear && !s.demo);
  while (pfeApplications.length < SEED_SIZES.pfeApplications) {
    addApplication(
      pick(finalYears),
      pick(pfeOffers),
      pick(['applied', 'applied', 'interview', 'accepted', 'rejected', 'draft']),
    );
  }

  // ---------- notifications ----------
  const NOTIFS: Record<Need, { kind: string; title: string; body: string; link: string }[]> = {
    rides: [
      {
        kind: 'ride_request',
        title: 'New seat request',
        body: 'Someone wants a seat on your ride to Tunis.',
        link: '/go/rides',
      },
      {
        kind: 'ride_accepted',
        title: 'Seat confirmed 🚗',
        body: 'Your seat home on Friday is confirmed.',
        link: '/go/rides',
      },
    ],
    food: [
      {
        kind: 'food_nearby',
        title: 'Extra food near you',
        body: 'Couscous zeyed, 3 portions, 5 min from your foyer.',
        link: '/go/food',
      },
      {
        kind: 'food_claimed',
        title: 'Your food was claimed',
        body: 'Thanks for not throwing it away 💛',
        link: '/go/food',
      },
    ],
    housing: [
      {
        kind: 'housing_match',
        title: 'A room matches your search',
        body: 'Colocation in your city, under your budget.',
        link: '/go/housing',
      },
    ],
    pfe: [
      {
        kind: 'pfe_match',
        title: '3 new PFE offers for you',
        body: 'They match your stack. Deadline in 2 weeks.',
        link: '/pfe',
      },
      {
        kind: 'pfe_status',
        title: 'Interview invitation',
        body: 'Your application moved to interview.',
        link: '/pfe/applications',
      },
    ],
    study: [
      {
        kind: 'study_invite',
        title: 'Study session tonight',
        body: 'Your group revises chapter 3 at 20:00.',
        link: '/study',
      },
      {
        kind: 'message',
        title: 'New message in your group',
        body: 'I have the notes, sending now.',
        link: '/study',
      },
    ],
    wallet: [
      {
        kind: 'wallet_topup',
        title: 'Top-up received',
        body: 'Your parent added 50.000 TND (test money).',
        link: '/wallet',
      },
      {
        kind: 'wallet_low',
        title: 'Balance getting low',
        body: 'You have less than 10 TND left this month.',
        link: '/wallet',
      },
    ],
  };
  const notifications: Doc[] = [];
  for (const s of students) {
    if (!s.verifiedAt) continue;
    const count = s.demo ? int(8, 15) : int(0, 2);
    for (let k = 0; k < count && s.needs.length > 0; k++) {
      const need = pick(s.needs);
      const n = pick(NOTIFS[need]);
      const createdAt = at(-int(0, 10), int(8, 22));
      notifications.push({
        id: oid(),
        studentId: s.id,
        need,
        ...n,
        readAt: chance(0.5) ? createdAt : null,
        createdAt,
        updatedAt: createdAt,
      });
    }
  }

  // ---------- reports ----------
  const reports: Doc[] = [];
  for (let i = 0; i < SEED_SIZES.reports; i++) {
    const post = posts[i * 7]!;
    const createdAt = at(-int(0, 5), 15);
    reports.push({
      id: oid(),
      reporterId: otherThan(post.authorId as string).id,
      targetType: 'post',
      targetId: post.id,
      reason: pick(['spam', 'scam', 'inappropriate', 'other'] as const),
      note: 'Synthetic report for the moderation demo.',
      status: 'open',
      createdAt,
      updatedAt: createdAt,
    });
  }

  const dataset = {
    version: 1,
    anchor: anchor.toISOString(),
    students,
    parents,
    parentLinks,
    merchants,
    wallets,
    transactions,
    posts,
    comments,
    conversations,
    messages,
    studyGroups,
    companies,
    pfeOffers,
    pfeApplications,
    notifications,
    reports,
  };
  // JSON round-trip: Dates become ISO strings and undefined fields disappear, exactly as stored.
  return JSON.parse(JSON.stringify(dataset)) as DemoDataset;
}

export function buildDemoData(anchorIso: string = ANCHOR): DemoDataset {
  return addMoneyData(enrichDemoData(buildBaseData(anchorIso)));
}
