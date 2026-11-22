/**
 * Mode 1 context: the app decides what the message is about and attaches a few relevant local results,
 * so the AI service never needs to query our data.
 */
import { type Repositories } from '@/data/repositories/types';
import { type Post, type Student, type StudyPost } from '@/data/schemas';
import { budgetFacts, loadMoney } from '@/features/money/summary';
import { type AIContext, type AIProfile, type AIScreen, type ContextResult } from './types';

export type Intent = 'rides' | 'food' | 'housing' | 'pfe' | 'study' | 'budget' | 'general';

const KEYWORDS: Record<Exclude<Intent, 'general'>, string[]> = {
  rides: [
    'ride',
    'lift',
    'car',
    'go home',
    'louage',
    'metro',
    'trajet',
    'covoiturage',
    'rentrer',
    'كرهبة',
    'للدار',
    'نروّح',
    'روحة',
    'لواج',
    'مترو',
    'نوصل',
  ],
  food: [
    'food',
    'eat',
    'hungry',
    'meal',
    'dinner',
    'lunch',
    'manger',
    'repas',
    'faim',
    'ماكلة',
    'جيعان',
    'ناكل',
    'عشاء',
    'فطور',
  ],
  housing: [
    'room',
    'house',
    'housing',
    'colocation',
    'rent',
    'flat',
    'logement',
    'chambre',
    'loyer',
    'بيت',
    'سكنى',
    'كراء',
    'نلوّج',
    'دار',
  ],
  pfe: ['pfe', 'internship', 'stage', 'company', 'stack', 'entreprise', 'ستاج', 'شركة'],
  study: [
    'study',
    'exam',
    'revise',
    'partner',
    'group',
    'révision',
    'réviser',
    'examen',
    'نقرا',
    'قراية',
    'امتحان',
    'يقرا',
    'ds',
  ],
  budget: [
    'budget',
    'money',
    'balance',
    'spend',
    'wallet',
    'argent',
    'solde',
    'dépense',
    'فلوس',
    'ميزانية',
    'قدّاش',
    'قداش',
    'بقالي',
  ],
};

const SCREEN_INTENT: Partial<Record<AIScreen, Intent>> = {
  rides: 'rides',
  food: 'food',
  housing: 'housing',
  pfe: 'pfe',
  study: 'study',
  wallet: 'budget',
};

/**
 * Latin keywords match whole words only ("car" must not match "card"). Arabic keywords match inside words,
 * because prefixes attach to them (الماكلة, للدار).
 */
const matches = (text: string, word: string) =>
  /[a-z]/.test(word) ? new RegExp(`(^|[^\\p{L}])${word}($|[^\\p{L}])`, 'u').test(text) : text.includes(word);

/** Keyword scoring in Darija, English and French; the current screen breaks ties and fills silence. */
export function detectIntent(message: string, screen: AIScreen): Intent {
  const text = message.toLowerCase();
  let best: Intent = 'general';
  let bestScore = 0;
  for (const [intent, words] of Object.entries(KEYWORDS) as [Exclude<Intent, 'general'>, string[]][]) {
    let score = words.filter((w) => matches(text, w)).length;
    if (SCREEN_INTENT[screen] === intent) score += 0.5;
    if (score > bestScore) {
      best = intent;
      bestScore = score;
    }
  }
  return best;
}

function toProfile(s: Student): AIProfile {
  return {
    firstName: s.firstName,
    university: s.university,
    faculty: s.faculty,
    level: s.level,
    year: s.year,
    isFinalYear: s.isFinalYear,
    city: s.city,
    homeCity: s.homeCity,
    hasCar: s.hasCar,
    needs: s.needs,
    dietary: s.dietary,
    skills: s.skills,
    monthlyBudget: s.monthlyBudget,
  };
}

async function allPosts(repos: Repositories, type: Post['type'], viewerId: string): Promise<Post[]> {
  const out: Post[] = [];
  let cursor: string | undefined;
  do {
    const page = await repos.posts.list({ type, cursor, limit: 50 }, viewerId);
    out.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return out;
}

const MAX_RESULTS = 3;

async function resultsFor(
  intent: Intent,
  repos: Repositories,
  me: Student,
  now: Date,
): Promise<ContextResult[]> {
  const nowIso = now.toISOString();
  switch (intent) {
    case 'rides': {
      const rides = (await allPosts(repos, 'ride', me.id)).flatMap((p) =>
        p.type === 'ride' &&
        p.details.kind === 'offer' &&
        p.details.status === 'open' &&
        p.details.departAt > nowIso
          ? [p]
          : [],
      );
      const home = me.homeCity ?? me.city;
      const score = (p: (typeof rides)[number]) =>
        (p.details.from.city === me.city ? 1 : 0) + (p.details.to.city === home ? 2 : 0);
      return rides
        .sort((a, b) => score(b) - score(a) || a.details.departAt.localeCompare(b.details.departAt))
        .slice(0, MAX_RESULTS)
        .map((p) => ({
          kind: 'ride',
          id: p.id,
          title: `${p.details.from.city} → ${p.details.to.city}`,
          subtitle: p.details.from.spot ?? p.details.from.city,
          facts: {
            departAt: p.details.departAt,
            seatsLeft: p.details.seatsTotal - p.details.seatsTaken,
            contribution: p.details.contribution,
          },
        }));
    }
    case 'food': {
      return (await allPosts(repos, 'food', me.id))
        .flatMap((p) =>
          p.type === 'food' &&
          p.details.kind === 'giveaway' &&
          p.details.status === 'available' &&
          p.details.availableUntil > nowIso &&
          p.details.pickup.city === me.city
            ? [p]
            : [],
        )
        .slice(0, MAX_RESULTS)
        .map((p) => ({
          kind: 'food',
          id: p.id,
          title: p.details.dish,
          subtitle: p.details.pickup.spot ?? p.details.pickup.city,
          facts: { portions: p.details.portions, availableUntil: p.details.availableUntil },
        }));
    }
    case 'housing': {
      const budget = me.monthlyBudget ?? Number.POSITIVE_INFINITY;
      return (await allPosts(repos, 'housing', me.id))
        .flatMap((p) =>
          p.type === 'housing' &&
          p.details.kind !== 'looking' &&
          p.details.status === 'open' &&
          p.city === me.city
            ? [p]
            : [],
        )
        .sort(
          (a, b) =>
            Number(a.details.rent > budget) - Number(b.details.rent > budget) ||
            a.details.rent - b.details.rent,
        )
        .slice(0, MAX_RESULTS)
        .map((p) => ({
          kind: 'housing',
          id: p.id,
          title: p.title,
          subtitle: p.details.location.spot ?? p.city,
          facts: { rent: p.details.rent, roommates: p.details.roommates },
        }));
    }
    case 'pfe': {
      const skills = new Set(me.skills.map((s) => s.toLowerCase()));
      const offers = (await repos.pfe.listOffers({ limit: 50 })).items.filter((o) => o.deadline > nowIso);
      const overlap = (stack: string[]) => stack.filter((s) => skills.has(s.toLowerCase())).length;
      return offers
        .sort((a, b) => overlap(b.stack) - overlap(a.stack) || a.deadline.localeCompare(b.deadline))
        .slice(0, MAX_RESULTS)
        .map((o) => ({
          kind: 'pfe_offer',
          id: o.id,
          title: o.title,
          subtitle: `${o.company?.name ?? ''} · ${o.city}`,
          facts: { deadline: o.deadline, stack: o.stack.join(', '), matchingSkills: overlap(o.stack) },
        }));
    }
    case 'study': {
      // Study-partner posts with free spots, people online now first.
      return (await allPosts(repos, 'study', me.id))
        .filter((p): p is StudyPost => p.type === 'study' && p.author.id !== me.id)
        .filter((p) => {
          const members = p.details.memberIds ?? [];
          return members.length < (p.details.spotsTotal ?? 1) && !members.includes(me.id);
        })
        .sort((a, b) => Number(Boolean(b.details.onlineNow)) - Number(Boolean(a.details.onlineNow)))
        .slice(0, MAX_RESULTS)
        .map((p) => ({
          kind: 'study_group',
          id: p.id,
          title: p.details.topic ? `${p.details.subject} · ${p.details.topic}` : p.details.subject,
          subtitle: p.author.displayName,
          facts: { place: p.details.placeType ?? '', onlineNow: Boolean(p.details.onlineNow) },
        }));
    }
    case 'budget': {
      const money = await loadMoney(repos, me.id);
      if (!money) return [];
      const since = new Date(now.getTime() - 30 * 86_400_000).toISOString();
      const spent30d = money.transactions
        .filter((t) => t.type === 'expense' && t.date >= since)
        .reduce((acc, t) => acc + t.amount, 0);
      return [
        {
          kind: 'budget',
          id: money.wallet.id,
          title: 'wallet',
          subtitle: 'this month',
          facts: { ...budgetFacts(money, now), spent30d },
        },
      ];
    }
    default:
      return [];
  }
}

export async function buildAIContext(
  repos: Repositories,
  input: { studentId: string; screen: AIScreen; message: string; now?: Date },
): Promise<{ intent: Intent; context: AIContext }> {
  const me = await repos.students.getById(input.studentId);
  if (!me) throw new Error('buildAIContext: unknown student');
  const intent = detectIntent(input.message, input.screen);
  const results = await resultsFor(intent, repos, me, input.now ?? new Date());
  return { intent, context: { screen: input.screen, profile: toProfile(me), results } };
}
