import { type City } from '@/data/reference/tunisia';
import { type Need } from '@/data/schemas';

export interface DemoStudent {
  studentId: string;
  firstName: string;
  lastName: string;
  university: string;
  faculty: string;
  level: 'licence' | 'master' | 'engineering';
  year: number;
  isFinalYear: boolean;
  field: string;
  city: City;
  homeCity?: City;
  livesIn?: 'family' | 'foyer' | 'shared_house' | 'studio';
  hasCar: boolean;
  needs: Need[];
  dietary: ('vegetarian' | 'vegan' | 'no_pork' | 'gluten_free' | 'lactose_free' | 'halal')[];
  monthlyBudget?: number;
  bio?: string;
  skills: string[];
  onboardingCompleted: boolean;
  verified: boolean;
  /** Final wallet balance in millimes after the seeded history. */
  walletBalance: number;
  /** Parent link: active (parent already linked) or pending (code ready to type in /parent). */
  parentLink?: { inviteCode: string; status: 'active' | 'pending'; parentName?: string };
  persona: string;
}

/** Demo logins. These IDs are stable and documented in docs/PLAN.md and the README. */
export const DEMO_STUDENTS: DemoStudent[] = [
  {
    studentId: 'TN24-00001',
    firstName: 'Amine',
    lastName: 'Trabelsi',
    university: 'US',
    faculty: 'ENISO',
    level: 'engineering',
    year: 3,
    isFinalYear: true,
    field: 'Software engineering',
    city: 'Sousse',
    homeCity: 'Tunis',
    livesIn: 'foyer',
    hasCar: false,
    needs: ['rides', 'food', 'housing', 'pfe', 'study', 'wallet'],
    dietary: ['halal'],
    monthlyBudget: 320_000,
    bio: 'Final-year software engineering at ENISo. Always looking for a ride to Tunis on Fridays.',
    skills: ['React', 'Node.js', 'Python', 'Docker', 'MongoDB'],
    onboardingCompleted: true,
    verified: true,
    walletBalance: 86_500,
    parentLink: { inviteCode: 'TRB7K2', status: 'active', parentName: 'Mounir Trabelsi' },
    persona:
      'Rich demo account: final year (PFE hub unlocked), all six pillars, parent linked, lots of activity.',
  },
  {
    studentId: 'TN24-00002',
    firstName: 'Eya',
    lastName: 'Gharbi',
    university: 'UTM',
    faculty: 'FST',
    level: 'licence',
    year: 1,
    isFinalYear: false,
    field: 'Computer science',
    city: 'Tunis',
    hasCar: false,
    needs: [],
    dietary: [],
    skills: [],
    onboardingCompleted: false,
    verified: false,
    walletBalance: 0,
    persona: 'First sign-in: walks through card scan, verification and the needs onboarding.',
  },
  {
    studentId: 'TN24-00003',
    firstName: 'Skander',
    lastName: 'Jebali',
    university: 'UM',
    faculty: 'ENIM',
    level: 'engineering',
    year: 2,
    isFinalYear: false,
    field: 'Electrical engineering',
    city: 'Monastir',
    homeCity: 'Tunis',
    livesIn: 'shared_house',
    hasCar: true,
    needs: ['rides', 'study', 'wallet'],
    dietary: [],
    monthlyBudget: 250_000,
    skills: ['Embedded C', 'IoT'],
    onboardingCompleted: true,
    verified: true,
    walletBalance: 41_200,
    parentLink: { inviteCode: 'K7M2QA', status: 'pending' },
    persona: 'Driver: offers free seats Monastir to Tunis. Has a pending parent invite code to demo /parent.',
  },
  {
    studentId: 'TN24-00004',
    firstName: 'Mariem',
    lastName: 'Hammami',
    university: 'USF',
    faculty: 'FSS',
    level: 'licence',
    year: 2,
    isFinalYear: false,
    field: 'Biology',
    city: 'Sfax',
    homeCity: 'Gabès',
    livesIn: 'foyer',
    hasCar: false,
    needs: ['food', 'study', 'wallet'],
    dietary: ['vegetarian'],
    monthlyBudget: 180_000,
    skills: [],
    onboardingCompleted: true,
    verified: true,
    walletBalance: 27_800,
    persona: 'Foyer resident in Sfax: food sharing and study partners, tight budget.',
  },
  {
    studentId: 'TN24-00005',
    firstName: 'Oussema',
    lastName: 'Mejri',
    university: 'UCAR',
    faculty: 'IHEC',
    level: 'master',
    year: 2,
    isFinalYear: true,
    field: 'Finance',
    city: 'Ariana',
    homeCity: 'Kairouan',
    livesIn: 'studio',
    hasCar: false,
    needs: ['housing', 'pfe', 'wallet'],
    dietary: [],
    monthlyBudget: 400_000,
    skills: ['Power BI', 'SAP'],
    onboardingCompleted: true,
    verified: true,
    walletBalance: 132_000,
    persona: 'Master student looking for a colocation and a finance PFE.',
  },
  {
    studentId: 'TN24-00006',
    firstName: 'Nour',
    lastName: 'Ayari',
    university: 'US',
    faculty: 'ISITCOM',
    level: 'licence',
    year: 3,
    isFinalYear: true,
    field: 'Multimedia',
    city: 'Sousse',
    homeCity: 'Mahdia',
    livesIn: 'family',
    hasCar: false,
    needs: ['wallet', 'food', 'rides'],
    dietary: [],
    monthlyBudget: 150_000,
    skills: ['Figma'],
    onboardingCompleted: true,
    verified: true,
    walletBalance: 2_300,
    parentLink: { inviteCode: 'AYR4N8', status: 'active', parentName: 'Leila Ayari' },
    persona: 'Low balance (2.300 TND): triggers the low-balance alert and the parent top-up story.',
  },
];

/** Shared password of every demo login (documented in the README). */
export const DEMO_PASSWORD = 'Taleb2026!';

/** Login email and verification status of each demo account. */
export const DEMO_ACCOUNTS: Record<
  string,
  { email: string; status: 'unverified' | 'pending' | 'approved' | 'rejected'; reason?: string }
> = {
  'TN24-00001': { email: 'amine@example.com', status: 'approved' },
  'TN24-00002': { email: 'eya@example.com', status: 'unverified' },
  'TN24-00003': { email: 'skander@example.com', status: 'approved' },
  'TN24-00004': {
    email: 'mariem@example.com',
    status: 'rejected',
    reason: 'The photo is blurry: we can’t read your student number. Please retake it in good light.',
  },
  'TN24-00005': { email: 'oussema@example.com', status: 'approved' },
  'TN24-00006': { email: 'nour@example.com', status: 'pending' },
};
