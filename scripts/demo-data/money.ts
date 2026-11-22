/**
 * Third pass: the "My Money" data (merchants, wallets, transactions, savings goals, recurring items).
 * It replaces the Phase 0 wallet records and uses its own seeded Faker, so every other record stays identical.
 *
 * Demo stories (see MONEY_STORIES): Oussema is comfortable, Amine is fine but overspends on food and pays for
 * transport, Skander is almost broke until his allowance. Eya has no wallet: she gets the new-student setup.
 * Every wallet's history never goes below zero and its balance is the sum of its transactions.
 */
import { Faker, en } from '@faker-js/faker';
import {
  type DemoDataset,
  type MerchantRecord,
  type RecurringItemRecord,
  type SavingsGoalRecord,
  type StudentRecord,
  type TransactionRecord,
  type WalletRecord,
} from '@/data/records';
import { type City } from '@/data/reference/tunisia';
import { type MoneyCategory, type TransactionSource } from '@/data/schemas';

const MONEY_SEED = 5858;
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** History length in days. */
const HISTORY_DAYS = 70;

/** Final balances of the demo wallets, in millimes (documented in the README). */
export const MONEY_STORIES: Record<string, { balance: number; story: string }> = {
  'TN24-00001': {
    balance: 146_500,
    story: 'Amine: food spending up, paid louages home, a goal behind schedule',
  },
  'TN24-00003': { balance: 9_400, story: 'Skander: low balance, money runs out before his allowance' },
  'TN24-00004': { balance: 27_800, story: 'Mariem: small budget' },
  'TN24-00005': { balance: 1_180_250, story: 'Oussema: comfortable, saving for a laptop on schedule' },
  'TN24-00006': { balance: 2_300, story: 'Nour: almost empty' },
};
/** Demo students that start with no wallet (new-student setup). */
export const NO_WALLET = ['TN24-00002'];

/** Fictional or generic merchant names (public transport operators are public services). */
const MERCHANTS: { name: string; category: MoneyCategory; city: City; university: string | null }[] = [
  { name: 'Restaurant Universitaire Sahloul', category: 'food', city: 'Sousse', university: 'US' },
  { name: 'Restaurant Universitaire El Manar', category: 'food', city: 'Tunis', university: 'UTM' },
  { name: 'Restaurant Universitaire Monastir', category: 'food', city: 'Monastir', university: 'UM' },
  { name: 'Restaurant Universitaire Sfax', category: 'food', city: 'Sfax', university: 'USF' },
  { name: 'Café El Wafa', category: 'food', city: 'Sousse', university: null },
  { name: 'Café La Fac', category: 'food', city: 'Tunis', university: null },
  { name: 'Café Skanes', category: 'food', city: 'Monastir', university: null },
  { name: 'Café Soukra', category: 'food', city: 'Sfax', university: null },
  { name: 'Café Ennasr', category: 'food', city: 'Ariana', university: null },
  { name: 'Fast Food Le Campus', category: 'food', city: 'Sousse', university: null },
  { name: 'Sandwicherie Chez Hamma', category: 'food', city: 'Tunis', university: null },
  { name: 'Superette Ennour', category: 'food', city: 'Sousse', university: null },
  { name: 'Mini Market El Ghazala', category: 'food', city: 'Ariana', university: null },
  { name: 'Superette Corniche', category: 'food', city: 'Monastir', university: null },
  { name: 'Superette El Medina', category: 'food', city: 'Sfax', university: null },
  { name: 'Métro du Sahel (recharge)', category: 'transport', city: 'Monastir', university: null },
  { name: 'Transtu (recharge)', category: 'transport', city: 'Tunis', university: null },
  { name: 'Station Louage Sousse', category: 'transport', city: 'Sousse', university: null },
  { name: 'Station Louage Sfax', category: 'transport', city: 'Sfax', university: null },
  { name: 'Station Service Skanes', category: 'transport', city: 'Monastir', university: null },
  { name: 'Taxi collectif Ariana', category: 'transport', city: 'Ariana', university: null },
  { name: 'Copy Center Khezama', category: 'study', city: 'Sousse', university: null },
  { name: 'Imprimerie du Campus', category: 'study', city: 'Tunis', university: null },
  { name: 'Print Express Sfax', category: 'study', city: 'Sfax', university: null },
  { name: 'Librairie Al Kitab', category: 'study', city: 'Tunis', university: null },
  { name: 'Librairie Sahel', category: 'study', city: 'Sousse', university: null },
  { name: 'Photocopie Skanes', category: 'study', city: 'Monastir', university: null },
  { name: 'Librairie Ennasr', category: 'study', city: 'Ariana', university: null },
  { name: 'Recharge mobile', category: 'phone_internet', city: 'Tunis', university: null },
  { name: 'Fibre Box Maison', category: 'phone_internet', city: 'Ariana', university: null },
  { name: 'Cinéma Les Palmiers', category: 'leisure', city: 'Sousse', university: null },
  { name: 'FitCampus Ariana', category: 'leisure', city: 'Ariana', university: null },
  { name: 'StreamBox (abonnement)', category: 'leisure', city: 'Tunis', university: null },
  { name: 'Bowling Marina', category: 'leisure', city: 'Monastir', university: null },
  { name: 'Pharmacie du Campus', category: 'health', city: 'Sousse', university: null },
  { name: 'Pharmacie Ennasr', category: 'health', city: 'Ariana', university: null },
  { name: 'Pharmacie Centrale Sfax', category: 'health', city: 'Sfax', university: null },
  { name: 'Pharmacie Skanes', category: 'health', city: 'Monastir', university: null },
];

/** Typical student prices per purchase, in millimes. */
const SPEND: Record<MoneyCategory, [number, number]> = {
  food: [1_200, 9_500],
  transport: [900, 12_000],
  rent_bills: [20_000, 60_000],
  study: [500, 18_000],
  phone_internet: [5_000, 15_000],
  leisure: [5_000, 25_000],
  health: [3_000, 20_000],
  other: [2_000, 15_000],
};

interface Planned {
  day: number;
  hour: number;
  type: 'income' | 'expense';
  amount: number;
  category: MoneyCategory;
  merchant?: MerchantRecord | null;
  merchantName?: string | null;
  note?: string | null;
  source: TransactionSource;
  parentId?: string | null;
}

export function addMoneyData(ds: DemoDataset): DemoDataset {
  const f = new Faker({ locale: [en] });
  f.seed(MONEY_SEED);
  const oid = () => f.database.mongodbObjectId();
  const int = (min: number, max: number) => f.number.int({ min, max });
  const chance = (p: number) => f.datatype.boolean({ probability: p });
  const pick = <T>(arr: readonly T[]): T => f.helpers.arrayElement(arr);
  /** Rounded to 100 millimes, like real prices. */
  const price = (min: number, max: number) => Math.round(int(min, max) / 100) * 100;
  const anchor = Date.parse(ds.anchor);
  const at = (day: number, hour = 12, minute = 0) =>
    new Date(anchor + day * DAY + hour * HOUR + minute * 60_000).toISOString();

  const merchants: MerchantRecord[] = MERCHANTS.map((m, i) => ({
    id: oid(),
    ...m,
    terminalCode: `TRM-${201 + i}`,
    createdAt: at(-200),
    updatedAt: at(-200),
  }));
  const merchantNamed = (name: string) => merchants.find((m) => m.name === name)!;
  const localMerchant = (city: City, category: MoneyCategory) => {
    const local = merchants.filter((m) => m.category === category && m.city === city);
    const pool = local.length ? local : merchants.filter((m) => m.category === category);
    return pool.length ? pick(pool) : null;
  };
  const activeParent = (studentId: string) =>
    ds.parentLinks.find((l) => l.studentId === studentId && l.status === 'active')?.parentId ?? null;

  const wallets: WalletRecord[] = [];
  const transactions: TransactionRecord[] = [];
  const goals: SavingsGoalRecord[] = [];
  const recurring: RecurringItemRecord[] = [];
  let txCounter = 0;

  /**
   * Writes a wallet's history. An opening income on the first day makes the final balance land on `target`
   * (or on a random comfortable amount), and guarantees the balance never goes below zero.
   */
  const writeHistory = (walletId: string, plan: Planned[], target: number | null) => {
    plan.sort((a, b) => a.day - b.day || a.hour - b.hour);
    let running = 0;
    let lowest = 0;
    for (const p of plan) {
      running += p.type === 'income' ? p.amount : -p.amount;
      lowest = Math.min(lowest, running);
    }
    // A small target after a lot of income: yesterday's rent absorbs the difference.
    if (target !== null && running - lowest > target) {
      const extra = running - lowest - target;
      plan.push(
        expense(-1, 'rent_bills', extra, null, { merchantName: 'Loyer', source: 'manual', hour: 22 }),
      );
      running -= extra;
    }
    const opening = target === null ? -lowest + price(5_000, 60_000) : target - running;
    if (opening + lowest < 0 || opening < 0) {
      throw new Error(`Money story for wallet ${walletId} cannot land on ${target} without going negative`);
    }
    const all: Planned[] =
      opening > 0
        ? [
            {
              day: -HISTORY_DAYS,
              hour: 9,
              type: 'income',
              amount: opening,
              category: 'other',
              source: 'manual',
              note: null,
            },
            ...plan,
          ]
        : plan;
    // Dates strictly increase in plan order, so the running balance seen by the app is the one checked above.
    let last = 0;
    for (const p of all) {
      const ms = Math.max(Date.parse(at(p.day, p.hour, int(0, 59))), last + 60_000);
      last = ms;
      const date = new Date(ms).toISOString();
      transactions.push({
        id: oid(),
        walletId,
        type: p.type,
        amount: p.amount,
        category: p.category,
        merchantId: p.merchant?.id ?? null,
        merchantName: p.merchant?.name ?? p.merchantName ?? null,
        note: p.note ?? null,
        date,
        source: p.source,
        parentId: p.parentId ?? null,
        idempotencyKey: `seed-money-${++txCounter}`,
        test: true,
        createdAt: date,
        updatedAt: date,
      });
    }
    return all.at(-1) ? at(all.at(-1)!.day, all.at(-1)!.hour) : at(-HISTORY_DAYS);
  };

  const expense = (
    day: number,
    category: MoneyCategory,
    amount: number,
    merchant: MerchantRecord | null,
    extra: Partial<Planned> = {},
  ): Planned => ({
    day,
    hour: extra.hour ?? int(8, 20),
    type: 'expense',
    amount,
    category,
    merchant,
    source: merchant && chance(0.6) ? 'payment' : 'manual',
    ...extra,
  });
  const income = (
    day: number,
    amount: number,
    source: TransactionSource,
    extra: Partial<Planned> = {},
  ): Planned => ({
    day,
    hour: 9,
    type: 'income',
    amount,
    category: 'other',
    source,
    ...extra,
  });
  const addRecurring = (
    s: StudentRecord,
    item: Omit<
      RecurringItemRecord,
      'id' | 'studentId' | 'active' | 'createdAt' | 'updatedAt' | 'parentId'
    > & {
      parentId?: string | null;
    },
  ) =>
    recurring.push({
      id: oid(),
      studentId: s.id,
      active: true,
      parentId: null,
      createdAt: at(-HISTORY_DAYS),
      updatedAt: at(-HISTORY_DAYS),
      ...item,
    });
  const addGoal = (
    s: StudentRecord,
    name: string,
    target: number,
    saved: number,
    start: number,
    end: number | null,
  ) =>
    goals.push({
      id: oid(),
      studentId: s.id,
      name,
      target,
      saved,
      deadline: end === null ? null : at(end, 23),
      createdAt: at(start),
      updatedAt: at(-2),
    });
  const wallet = (
    s: StudentRecord,
    settings: Pick<WalletRecord, 'budget' | 'resetDay' | 'incomeDay' | 'lowBalanceThreshold'>,
  ): WalletRecord => {
    const w: WalletRecord = {
      id: oid(),
      studentId: s.id,
      currency: 'TND',
      frozen: false,
      setupDone: true,
      ...settings,
      createdAt: at(-HISTORY_DAYS),
      updatedAt: at(-1),
    };
    wallets.push(w);
    return w;
  };

  // ---------- Amine: Sousse, goes home to Tunis by louage, weekly money from his father ----------
  const amineStory = (s: StudentRecord) => {
    const w = wallet(s, {
      budget: {
        monthlyTotal: 300_000,
        limits: [
          { category: 'food', limit: 150_000 },
          { category: 'transport', limit: 90_000 },
          { category: 'leisure', limit: 40_000 },
          { category: 'study', limit: 30_000 },
        ],
      },
      resetDay: 1,
      incomeDay: null,
      lowBalanceThreshold: 20_000,
    });
    const dad = activeParent(s.id);
    const plan: Planned[] = [];
    // Monday top-ups from his father (the anchor is a Sunday).
    for (let d = -69; d < 0; d += 7) plan.push(income(d, 60_000, 'parent', { parentId: dad }));
    for (const d of [-56, -26])
      plan.push(
        expense(d, 'rent_bills', 45_000, null, {
          merchantName: 'Foyer universitaire',
          source: 'manual',
          hour: 10,
        }),
      );
    for (const d of [-50, -20])
      plan.push(expense(d, 'phone_internet', 10_000, merchantNamed('Recharge mobile'), { hour: 18 }));
    const ru = merchantNamed('Restaurant Universitaire Sahloul');
    const cafe = merchantNamed('Café El Wafa');
    const fastFood = merchantNamed('Fast Food Le Campus');
    for (let d = -60; d < 0; d++) {
      const recent = d >= -30;
      // Lunch: the canteen most days before; lately more fast food.
      if (recent ? chance(0.85) : chance(0.55)) {
        plan.push(
          recent && chance(0.6)
            ? expense(d, 'food', price(6_000, 11_000), fastFood, { hour: 13 })
            : expense(d, 'food', price(3_500, 6_500), ru, { hour: 12 }),
        );
      }
      // Coffee and snacks: small amounts that add up.
      if (chance(recent ? 0.6 : 0.3))
        plan.push(expense(d, 'food', price(1_200, 2_600), cafe, { hour: 10, source: 'payment' }));
    }
    // Louage home on Fridays, back on Sundays (Friday = day -2).
    for (const d of [-37, -23, -16, -9, -2])
      plan.push(expense(d, 'transport', 11_000, merchantNamed('Station Louage Sousse'), { hour: 16 }));
    for (const d of [-21, -14, -7])
      plan.push(
        expense(d, 'transport', 11_000, null, {
          merchantName: 'Louage Tunis → Sousse',
          source: 'manual',
          hour: 18,
        }),
      );
    for (const d of [-44, -28, -12, -5])
      plan.push(
        expense(d, 'study', price(2_000, 6_000), merchantNamed('Copy Center Khezama'), {
          note: d === -5 ? 'Polycopié Réseaux' : null,
        }),
      );
    plan.push(expense(-33, 'leisure', 8_000, merchantNamed('Cinéma Les Palmiers'), { hour: 20 }));
    plan.push(expense(-11, 'leisure', 8_000, merchantNamed('Cinéma Les Palmiers'), { hour: 20 }));
    plan.push(expense(-40, 'health', 7_500, merchantNamed('Pharmacie du Campus')));
    w.updatedAt = writeHistory(w.id, plan, MONEY_STORIES[s.studentId]!.balance);
    addRecurring(s, {
      kind: 'allowance',
      label: 'Papa',
      amount: 60_000,
      category: 'other',
      cadence: 'weekly',
      nextDate: at(1, 9),
      parentId: dad,
    });
    addRecurring(s, {
      kind: 'rent',
      label: 'Foyer universitaire',
      amount: 45_000,
      category: 'rent_bills',
      cadence: 'monthly',
      nextDate: at(4, 10),
    });
    addRecurring(s, {
      kind: 'subscription',
      label: 'Forfait mobile',
      amount: 10_000,
      category: 'phone_internet',
      cadence: 'monthly',
      nextDate: at(10, 18),
    });
    addGoal(s, 'Djerba cet été', 400_000, 25_000, -60, 120);
  };

  // ---------- Oussema: Ariana, scholarship + part-time job, shared flat, saving for a laptop ----------
  const oussemaStory = (s: StudentRecord) => {
    const w = wallet(s, {
      budget: {
        monthlyTotal: 750_000,
        limits: [
          { category: 'food', limit: 260_000 },
          { category: 'rent_bills', limit: 320_000 },
          { category: 'leisure', limit: 80_000 },
        ],
      },
      resetDay: 1,
      incomeDay: 1,
      lowBalanceThreshold: 50_000,
    });
    const plan: Planned[] = [];
    for (const d of [-52, -21]) plan.push(income(d, 450_000, 'allowance', { note: 'Bourse + job' }));
    for (const d of [-49, -19])
      plan.push(
        expense(d, 'rent_bills', 220_000, null, {
          merchantName: 'Colocation Ennasr',
          source: 'manual',
          hour: 10,
        }),
      );
    plan.push(
      expense(-42, 'rent_bills', 24_500, null, { merchantName: 'Facture électricité', source: 'manual' }),
    );
    plan.push(
      expense(-12, 'rent_bills', 26_800, null, { merchantName: 'Facture électricité', source: 'manual' }),
    );
    for (const d of [-45, -15])
      plan.push(expense(d, 'phone_internet', 35_000, merchantNamed('Fibre Box Maison'), { hour: 19 }));
    for (const d of [-48, -18])
      plan.push(expense(d, 'leisure', 30_000, merchantNamed('FitCampus Ariana'), { hour: 18 }));
    for (let d = -60; d < 0; d++) {
      if (chance(0.7))
        plan.push(expense(d, 'food', price(4_000, 9_000), merchantNamed('Café Ennasr'), { hour: 13 }));
      if (d % 6 === 0)
        plan.push(
          expense(d, 'food', price(15_000, 35_000), merchantNamed('Mini Market El Ghazala'), { hour: 19 }),
        );
      if (chance(0.15))
        plan.push(expense(d, 'transport', price(1_500, 4_000), merchantNamed('Taxi collectif Ariana')));
    }
    plan.push(expense(-26, 'study', 24_000, merchantNamed('Librairie Ennasr'), { note: 'Livre de stats' }));
    plan.push(expense(-8, 'health', 12_400, merchantNamed('Pharmacie Ennasr')));
    w.updatedAt = writeHistory(w.id, plan, MONEY_STORIES[s.studentId]!.balance);
    addRecurring(s, {
      kind: 'allowance',
      label: 'Bourse + job',
      amount: 450_000,
      category: 'other',
      cadence: 'monthly',
      nextDate: at(9, 9),
    });
    addRecurring(s, {
      kind: 'rent',
      label: 'Colocation Ennasr',
      amount: 220_000,
      category: 'rent_bills',
      cadence: 'monthly',
      nextDate: at(11, 10),
    });
    addRecurring(s, {
      kind: 'subscription',
      label: 'Fibre Box Maison',
      amount: 35_000,
      category: 'phone_internet',
      cadence: 'monthly',
      nextDate: at(15, 19),
    });
    addRecurring(s, {
      kind: 'subscription',
      label: 'FitCampus',
      amount: 30_000,
      category: 'leisure',
      cadence: 'monthly',
      nextDate: at(12, 18),
    });
    addGoal(s, 'Nouveau laptop', 1_500_000, 520_000, -90, 150);
  };

  // ---------- Skander: Monastir, drives home, allowance on the 5th, almost broke ----------
  const skanderStory = (s: StudentRecord) => {
    const w = wallet(s, {
      budget: {
        monthlyTotal: 200_000,
        limits: [
          { category: 'food', limit: 60_000 },
          { category: 'transport', limit: 80_000 },
        ],
      },
      resetDay: 5,
      incomeDay: 5,
      lowBalanceThreshold: 20_000,
    });
    const plan: Planned[] = [];
    for (const d of [-48, -17]) plan.push(income(d, 150_000, 'allowance', { note: 'Allocation' }));
    for (let d = -66; d < 0; d += 7)
      plan.push(
        expense(d, 'transport', price(20_000, 30_000), merchantNamed('Station Service Skanes'), { hour: 17 }),
      );
    for (let d = -60; d < 0; d++) {
      if (chance(0.75))
        plan.push(
          expense(
            d,
            'food',
            price(2_500, 6_500),
            pick([merchantNamed('Restaurant Universitaire Monastir'), merchantNamed('Café Skanes')]),
            { hour: 13 },
          ),
        );
    }
    for (const d of [-40, -10])
      plan.push(expense(d, 'phone_internet', 10_000, merchantNamed('Recharge mobile')));
    plan.push(expense(-6, 'leisure', 12_000, merchantNamed('Bowling Marina'), { hour: 21 }));
    w.updatedAt = writeHistory(w.id, plan, MONEY_STORIES[s.studentId]!.balance);
    addRecurring(s, {
      kind: 'allowance',
      label: 'Allocation',
      amount: 150_000,
      category: 'other',
      cadence: 'monthly',
      nextDate: at(13, 9),
    });
    addRecurring(s, {
      kind: 'subscription',
      label: 'Forfait mobile',
      amount: 10_000,
      category: 'phone_internet',
      cadence: 'monthly',
      nextDate: at(20, 10),
    });
  };

  // ---------- everyone else who wants a wallet: a plausible random month or two ----------
  const randomStory = (s: StudentRecord, target: number | null) => {
    const monthly = price(120_000, 400_000);
    const w = wallet(s, {
      budget: {
        monthlyTotal: Math.round((monthly * 0.9) / 10_000) * 10_000,
        limits: chance(0.7)
          ? [{ category: 'food', limit: Math.round((monthly * 0.4) / 10_000) * 10_000 }]
          : [],
      },
      resetDay: 1,
      incomeDay: chance(0.6) ? int(1, 10) : null,
      lowBalanceThreshold: 20_000,
    });
    const parentId = activeParent(s.id);
    const weekly = chance(0.4);
    const plan: Planned[] = [];
    if (weekly)
      for (let d = -int(60, 66); d < 0; d += 7)
        plan.push(
          income(d, Math.round(monthly / 4 / 1000) * 1000, parentId ? 'parent' : 'allowance', { parentId }),
        );
    else
      for (const d of [-int(50, 55), -int(20, 25)])
        plan.push(income(d, monthly, parentId ? 'parent' : 'allowance', { parentId }));
    const categories: MoneyCategory[] = [
      'food',
      'food',
      'food',
      'transport',
      'study',
      'leisure',
      'phone_internet',
      'health',
      'other',
    ];
    for (let d = -int(40, 60); d < 0; d += int(1, 3)) {
      const category = pick(categories);
      const [lo, hi] = SPEND[category];
      const m = localMerchant(s.city, category);
      plan.push(
        expense(
          d,
          category,
          price(lo, Math.min(hi, monthly / 8)),
          category === 'other' ? null : m,
          category === 'other' ? { merchantName: null, note: pick(['Cadeau', 'Vêtements', 'Coiffeur']) } : {},
        ),
      );
    }
    w.updatedAt = writeHistory(w.id, plan, target);
    const allowanceDay = int(2, 25);
    addRecurring(s, {
      kind: 'allowance',
      label: parentId ? 'Parents' : 'Bourse',
      amount: weekly ? Math.round(monthly / 4 / 1000) * 1000 : monthly,
      category: 'other',
      cadence: weekly ? 'weekly' : 'monthly',
      nextDate: at(weekly ? int(1, 7) : allowanceDay, 9),
      parentId,
    });
    if (chance(0.4))
      addRecurring(s, {
        kind: 'rent',
        label: 'Loyer',
        amount: price(60_000, 220_000),
        category: 'rent_bills',
        cadence: 'monthly',
        nextDate: at(int(1, 25), 10),
      });
    if (chance(0.3)) {
      const target2 = price(150_000, 900_000);
      addGoal(
        s,
        pick(['Laptop', 'Voyage', 'Permis', 'Téléphone']),
        target2,
        Math.round((target2 * int(5, 40)) / 100 / 1000) * 1000,
        -int(20, 80),
        int(30, 200),
      );
    }
  };

  for (const s of ds.students) {
    if (NO_WALLET.includes(s.studentId)) continue;
    if (s.studentId === 'TN24-00001') amineStory(s);
    else if (s.studentId === 'TN24-00005') oussemaStory(s);
    else if (s.studentId === 'TN24-00003') skanderStory(s);
    else if (MONEY_STORIES[s.studentId]) randomStory(s, MONEY_STORIES[s.studentId]!.balance);
    else if (s.needs.includes('wallet')) randomStory(s, null);
  }

  // Old notifications pointed to the Phase 0 /wallet screen.
  const notifications = ds.notifications.map((n) => (n.link === '/wallet' ? { ...n, link: '/money' } : n));

  // Keep a goal's savings inside its wallet balance (goals are envelopes inside the balance).
  for (const g of goals) {
    const w = wallets.find((x) => x.studentId === g.studentId)!;
    const balance = transactions
      .filter((t) => t.walletId === w.id)
      .reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0);
    const others = goals
      .filter((x) => x !== g && x.studentId === g.studentId)
      .reduce((a, x) => a + x.saved, 0);
    g.saved = Math.max(0, Math.min(g.saved, balance - others));
  }

  return {
    ...ds,
    merchants,
    wallets,
    transactions,
    savingsGoals: goals,
    recurringItems: recurring,
    notifications,
  };
}
