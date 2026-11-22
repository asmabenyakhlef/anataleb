/// <reference types="node" />
/**
 * Second pass over the Phase 0 dataset: adds what the full UI needs (accounts, verification, likes, rental and
 * study details, PFE details). It uses its own seeded Faker, so the original records and ids stay identical.
 */
import { createHash } from 'node:crypto';
import { Faker, en } from '@faker-js/faker';
import { type DemoDataset, type StudentRecord, type VerificationRecord } from '@/data/records';
import { UNIVERSITIES } from '@/data/reference/tunisia';
import { AMENITIES, type RentalType, type StudyPlace } from '@/data/schemas';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo';

const ENRICH_SEED = 4242;
const HOUR = 3_600_000;

/** Same scheme as the app (src/features/auth/password.ts): sha256 of `${salt}:${password}`, hex. */
export const hashPassword = (salt: string, password: string) =>
  createHash('sha256').update(`${salt}:${password}`, 'utf8').digest('hex');

const slug = (s: string, sep = '.') =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, sep)
    .replace(new RegExp(`^\\${sep}|\\${sep}$`, 'g'), '');

const STUDY_TOPICS = [
  'Chapter 3 exercises',
  'Past exam papers',
  'Lab report',
  'Project review',
  'Mock oral exam',
  'Course summary sheets',
  'Problem set before the DS',
  'Reading group',
];

const MISSIONS: Record<string, string[]> = {
  software: [
    'Design and build new features with the product team',
    'Write automated tests and take part in code reviews',
    'Improve performance and monitoring of the platform',
    'Document the architecture and present it to the team',
  ],
  data_ai: [
    'Collect and clean the training data',
    'Train, evaluate and compare several models',
    'Deploy the best model behind an API',
    'Build a dashboard to follow model quality',
  ],
  networks_security: [
    'Audit the current infrastructure',
    'Write detection rules and response playbooks',
    'Automate configuration checks',
    'Train the team on the new procedures',
  ],
  embedded_iot: [
    'Develop and test firmware on the target board',
    'Integrate sensors and communication protocols',
    'Measure power consumption and optimize it',
    'Build a small monitoring dashboard',
  ],
  business_finance: [
    'Analyse the current reporting process',
    'Automate monthly reports',
    'Build KPI dashboards for management',
    'Present recommendations to the finance team',
  ],
  marketing: [
    'Analyse the target audience and competitors',
    'Plan and run digital campaigns',
    'Measure results and optimize the budget',
    'Produce content for social networks',
  ],
  industrial: [
    'Map the production process',
    'Measure OEE and find the main losses',
    'Run improvement workshops with operators',
    'Follow up the action plan',
  ],
  health: [
    'Gather requirements with doctors and staff',
    'Build the patient record module',
    'Make the data secure and compliant',
    'Train users and collect feedback',
  ],
};

const GENERIC_REQUIREMENTS = [
  'Final-year student, available for the full internship',
  'Curious, autonomous and good at teamwork',
  'Good written French or English',
];

const SUPERVISOR_ROLES = ['Tech lead', 'Engineering manager', 'Head of data', 'Project manager', 'CTO'];

function levelLabel(s: StudentRecord): string {
  const prefix = {
    licence: 'L',
    master: 'M',
    engineering: 'ING',
    medicine: 'MED',
    prep: 'PREP',
    doctorate: 'PhD',
  }[s.level];
  return `${prefix}${s.year}`;
}

export function enrichDemoData(d: DemoDataset): DemoDataset {
  const f = new Faker({ locale: [en] });
  f.seed(ENRICH_SEED);
  const pick = <T>(arr: readonly T[]): T => f.helpers.arrayElement(arr);
  const chance = (p: number) => f.datatype.boolean({ probability: p });
  const anchor = new Date(d.anchor);
  const at = (ms: number) => new Date(ms).toISOString();

  // ---------- accounts ----------
  const students: StudentRecord[] = d.students.map((s, i) => {
    const demo = DEMO_ACCOUNTS[s.studentId];
    const status = demo?.status ?? 'approved';
    const salt = f.string.hexadecimal({ length: 32, casing: 'lower', prefix: '' });
    const password = demo ? DEMO_PASSWORD : f.internet.password({ length: 14 });
    const age = f.number.int({ min: 18, max: 25 });
    const birth = new Date(
      Date.UTC(
        anchor.getUTCFullYear() - age,
        f.number.int({ min: 0, max: 11 }),
        f.number.int({ min: 1, max: 28 }),
      ),
    );
    return {
      ...s,
      email: demo?.email ?? `${slug(s.firstName)}.${slug(s.lastName)}${i}@example.com`,
      passwordSalt: salt,
      passwordHash: hashPassword(salt, password),
      birthDate: birth.toISOString().slice(0, 10),
      photoUri: null,
      hiddenPostIds: [],
      savedOfferIds: [],
      verifiedAt: status === 'approved' ? (s.verifiedAt ?? s.createdAt) : null,
    };
  });
  const byId = new Map(students.map((s) => [s.id, s]));

  // ---------- verification requests ----------
  const verifications: VerificationRecord[] = students.map((s) => {
    const demo = DEMO_ACCOUNTS[s.studentId];
    const status = demo?.status ?? 'approved';
    const created = Date.parse(s.createdAt);
    const submittedAt =
      status === 'unverified'
        ? null
        : status === 'pending'
          ? at(anchor.getTime() + 6 * HOUR)
          : status === 'rejected'
            ? at(anchor.getTime() - 40 * HOUR)
            : at(created + HOUR);
    const reviewedAt =
      status === 'approved'
        ? at(created + 5 * HOUR)
        : status === 'rejected'
          ? at(anchor.getTime() - 20 * HOUR)
          : null;
    return {
      id: f.database.mongodbObjectId(),
      studentId: s.id,
      status,
      documents:
        status === 'unverified'
          ? null
          : { kind: 'student_card', front: 'demo://student-card-front', back: 'demo://student-card-back' },
      submittedAt,
      reviewedAt,
      rejectionReason: status === 'rejected' ? (demo?.reason ?? null) : null,
      acknowledged: status === 'approved',
      createdAt: s.createdAt,
      updatedAt: reviewedAt ?? submittedAt ?? s.createdAt,
    };
  });

  // ---------- posts ----------
  const verifiedIds = students.filter((s) => s.verifiedAt).map((s) => s.id);
  const posts = d.posts.map((p) => {
    const others = verifiedIds.filter((id) => id !== p.authorId);
    const base = {
      ...p,
      photos: [] as string[],
      likedBy: f.helpers.arrayElements(others, { min: 0, max: 18 }),
    };
    const det = p.details as Record<string, unknown>;
    switch (p.type) {
      case 'ride':
        return {
          ...base,
          details: { ...det, passengerIds: f.helpers.arrayElements(others, det.seatsTaken as number) },
        };
      case 'housing': {
        const kind = det.kind as 'room' | 'colocation' | 'looking';
        const rentalType: RentalType =
          kind === 'looking'
            ? 'looking'
            : kind === 'room'
              ? pick(['single_room', 'single_room', 'free_bed'] as const)
              : pick(['shared_room', 'need_roommates', 'whole_apartment'] as const);
        const amenities = new Set(f.helpers.arrayElements(AMENITIES, { min: 2, max: 5 }));
        if (det.furnished) amenities.add('furnished');
        else amenities.delete('furnished');
        const city = (det.location as { city: string }).city;
        return {
          ...base,
          details: {
            ...det,
            rentalType,
            amenities: AMENITIES.filter((a) => amenities.has(a)),
            nearUniversity: UNIVERSITIES.find((u) => u.city === city)?.code,
          },
        };
      }
      case 'study': {
        const online = det.online as boolean;
        const placeType: StudyPlace = online
          ? pick(['discord', 'online_call'] as const)
          : pick(['coffee_shop', 'home', 'library', 'campus'] as const);
        const spotsTotal = f.number.int({ min: 2, max: 5 });
        const author = byId.get(p.authorId);
        return {
          ...base,
          details: {
            ...det,
            topic: pick(STUDY_TOPICS),
            placeType,
            durationMin: pick([60, 90, 120, 180]),
            level: author ? levelLabel(author) : undefined,
            spotsTotal,
            memberIds: f.helpers.arrayElements(others, f.number.int({ min: 0, max: spotsTotal - 1 })),
            link: online
              ? `https://meet.example.com/${f.string.alpha({ length: 3, casing: 'lower' })}-${f.string.alpha({ length: 4, casing: 'lower' })}`
              : undefined,
            onlineNow: chance(0.45),
          },
        };
      }
      default:
        return base;
    }
  });

  // ---------- PFE ----------
  const companies = d.companies.map((c) => {
    const domain = `${slug(c.name, '-')}.example`;
    return { ...c, website: `https://${domain}`, email: `pfe@${domain}` };
  });
  const companyById = new Map(companies.map((c) => [c.id, c]));
  const pfeOffers = d.pfeOffers.map((o) => {
    const c = companyById.get(o.companyId)!;
    const levels = [...o.levels];
    if (!levels.includes('licence') && chance(0.35)) levels.unshift('licence');
    return {
      ...o,
      levels,
      missions: f.helpers.arrayElements(MISSIONS[o.field] ?? MISSIONS.software!, 3),
      requirements: [`Good knowledge of ${o.stack.slice(0, 2).join(' and ')}`, ...GENERIC_REQUIREMENTS],
      supervisor: `${pick(['Sami', 'Hela', 'Karim', 'Rim', 'Walid', 'Imen'])} ${pick(['Ben Youssef', 'Gharsalli', 'Chebbi', 'Lahmar'])}, ${pick(SUPERVISOR_ROLES)}`,
      contactEmail: c.email,
      website: c.website,
      howToApply: `Send your CV, transcript and a short motivation note to ${c.email} with the reference ${o.reference}.`,
    };
  });

  // ---------- notifications ----------
  const names = students.map((s) => s.firstName);
  const notifications = d.notifications.map((n) => ({ ...n, params: { name: pick(names) } }));
  for (const s of students.filter((x) => x.demo && x.verifiedAt)) {
    const v = verifications.find((x) => x.studentId === s.id)!;
    notifications.push({
      id: f.database.mongodbObjectId(),
      studentId: s.id,
      kind: 'verification_approved',
      need: null,
      title: 'You are verified',
      body: 'Welcome to Ana Taleb.',
      link: '/home',
      params: { name: s.firstName },
      readAt: v.reviewedAt,
      createdAt: v.reviewedAt!,
      updatedAt: v.reviewedAt!,
    });
  }

  return { ...d, students, verifications, posts, companies, pfeOffers, notifications };
}
