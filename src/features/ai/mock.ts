/**
 * Deterministic stand-in for the AI service. Same input, same output: it answers from the context the
 * app prepared (Mode 1) and turns the results into action cards. Used whenever
 * EXPO_PUBLIC_AI_SERVICE_URL is not set.
 */
import { type AIEvent, type AIProvider, type ChatRequest, type ContextResult } from './types';

type Locale = ChatRequest['locale'];
type Topic = ContextResult['kind'] | 'none';

const REPLIES: Record<Topic, Record<'found' | 'empty', Record<Locale, string>>> = {
  ride: {
    found: {
      en: 'I found {n} rides that can get you home 🚗 Tap one to ask for a seat.',
      ar: 'لقيتلك {n} كرهبات تنجم تروّحك 🚗 انزل على وحدة واطلب بلاصة.',
      fr: "J'ai trouvé {n} trajets pour rentrer 🚗 Touche-en un pour demander une place.",
    },
    empty: {
      en: 'No ride matches right now. Post a request, drivers in your year will see it.',
      ar: 'ما لقيت حتى كرهبة توّا. انشر طلب، السوّاقة في عامك باش يشوفوه.',
      fr: 'Aucun trajet pour le moment. Publie une demande, les conducteurs la verront.',
    },
  },
  food: {
    found: {
      en: '{n} students near you have extra food today 🍲',
      ar: '{n} طلبة قريب ليك عندهم ماكلة زايدة اليوم 🍲',
      fr: "{n} étudiants près de toi ont des restes aujourd'hui 🍲",
    },
    empty: {
      en: 'Nothing to share near you right now. Ask the community, someone always cooks too much.',
      ar: 'ما فما شي قريب ليك توّا. اسأل الجماعة، ديما فما شكون طيّب برشا.',
      fr: "Rien près de toi pour l'instant. Demande à la communauté.",
    },
  },
  housing: {
    found: {
      en: 'Here are {n} places in your city, cheapest first 🏠',
      ar: 'هاو {n} بلايص في مدينتك، الأرخص الأول 🏠',
      fr: 'Voici {n} logements dans ta ville, du moins cher au plus cher 🏠',
    },
    empty: {
      en: 'No open room in your city right now. Post a "looking for a place" and owners will reach you.',
      ar: 'ما فما حتى بيت فارغ في مدينتك توّا. انشر "نلوّج على بلاصة".',
      fr: 'Aucun logement libre pour le moment. Publie une recherche.',
    },
  },
  pfe_offer: {
    found: {
      en: '{n} PFE offers match your skills best 💼',
      ar: '{n} عروض PFE يناسبو السكيلز متاعك 💼',
      fr: '{n} offres de PFE correspondent le mieux à tes compétences 💼',
    },
    empty: {
      en: 'No open PFE offer right now. Add your skills to your profile and check again soon.',
      ar: 'ما فما حتى عرض PFE مفتوح توّا. زيد السكيلز متاعك في البروفيل.',
      fr: 'Aucune offre de PFE ouverte. Ajoute tes compétences à ton profil.',
    },
  },
  study_group: {
    found: {
      en: '{n} study groups at your university still have room 📚',
      ar: '{n} جماعات قراية في جامعتك مازال فيهم بلاصة 📚',
      fr: '{n} groupes de révision dans ton université ont encore de la place 📚',
    },
    empty: {
      en: 'No open group right now. Start one, others are looking too.',
      ar: 'ما فما حتى جماعة مفتوحة توّا. ابدا وحدة، غيرك يلوّج زادة.',
      fr: "Aucun groupe ouvert. Crée-en un, d'autres cherchent aussi.",
    },
  },
  budget: {
    found: {
      en: 'You have {balance} DT. Safe to spend today: {safe} DT. This month you spent {spent} DT, mostly on {top}. {tip}',
      ar: 'عندك {balance} DT. تنجم تصرف اليوم {safe} DT. الشهر هذا صرفت {spent} DT، أكثرها في {top}. {tip}',
      fr: "Tu as {balance} DT. Tu peux dépenser {safe} DT aujourd'hui. Ce mois-ci tu as dépensé {spent} DT, surtout en {top}. {tip}",
    },
    empty: {
      en: 'Your wallet is empty for now. Invite a parent to top it up.',
      ar: 'المحفظة فارغة توّا. استدعي واحد من والديك باش يعبّيها.',
      fr: 'Ton portefeuille est vide. Invite un parent à le recharger.',
    },
  },
  none: {
    found: { en: '', ar: '', fr: '' },
    empty: {
      en: 'I can help with rides home, extra food, housing, PFE offers, study partners and your budget. What do you need?',
      ar: 'نجم نعاونك في الروحة للدار، الماكلة الزايدة، السكنى، عروض PFE، صحاب القراية والميزانية. شنوّة تحتاج؟',
      fr: "Je peux t'aider pour les trajets, les repas, le logement, les PFE, les révisions et ton budget. Tu as besoin de quoi ?",
    },
  },
};

/** The mock has no i18n access: small inline maps for the budget answer. */
const CATEGORY_NAMES: Record<'en' | 'ar' | 'fr', Record<string, string>> = {
  en: {
    food: 'food',
    transport: 'transport',
    rent_bills: 'rent and bills',
    study: 'study',
    phone_internet: 'phone and internet',
    leisure: 'leisure',
    health: 'health',
    other: 'other things',
  },
  ar: {
    food: 'الماكلة',
    transport: 'التنقل',
    rent_bills: 'الكراء والفواتير',
    study: 'القراية',
    phone_internet: 'التليفون والإنترنت',
    leisure: 'الترفيه',
    health: 'الصحة',
    other: 'حاجات أخرى',
  },
  fr: {
    food: 'nourriture',
    transport: 'transport',
    rent_bills: 'loyer et factures',
    study: 'études',
    phone_internet: 'téléphone et internet',
    leisure: 'loisirs',
    health: 'santé',
    other: 'autres',
  },
};
const TIP_LINES: Record<'en' | 'ar' | 'fr', Record<string, string>> = {
  en: {
    runs_out: 'Careful: at this pace the money runs out before your next income.',
    food_up: 'Food is up a lot: check the free food posts.',
    transport_rides: 'Free rides home could save you a lot.',
    rent_due: 'Rent is due soon.',
    budget_over: 'One category is over its budget.',
    budget_near: 'One category is close to its limit.',
  },
  ar: {
    runs_out: 'رد بالك: بالريتم هذا الفلوس تكمل قبل الدخل الجاي.',
    food_up: 'الماكلة زادت برشا: شوف بوستات الماكلة البلاش.',
    transport_rides: 'الكورسات البلاش للدار يوفرولك برشا.',
    rent_due: 'الكراء قريب.',
    budget_over: 'فما صنف فات الميزانية.',
    budget_near: 'فما صنف قريب يوصل للحد.',
  },
  fr: {
    runs_out: "Attention : à ce rythme, l'argent finit avant ton prochain revenu.",
    food_up: 'La nourriture a beaucoup augmenté : regarde les repas gratuits.',
    transport_rides: 'Les trajets gratuits peuvent te faire économiser.',
    rent_due: 'Le loyer arrive bientôt.',
    budget_over: 'Une catégorie dépasse son budget.',
    budget_near: 'Une catégorie approche de sa limite.',
  },
};

const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
const dinars = (millimes: number) => (millimes / 1000).toFixed(3);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MockAIProvider implements AIProvider {
  readonly name = 'mock' as const;
  /** Delay between streamed words, to feel like a real stream. 0 in tests. */
  constructor(private readonly wordDelayMs = 30) {}

  async *chat(request: ChatRequest, signal?: AbortSignal): AsyncIterable<AIEvent> {
    const results = request.context.results;
    const topic: Topic = results[0]?.kind ?? 'none';
    const locale = request.locale;
    let text: string;
    if (topic === 'budget') {
      const f = results[0]!.facts;
      text = fill(REPLIES.budget.found[locale], {
        balance: dinars(Number(f.balance ?? 0)),
        safe: dinars(Number(f.safeToSpendToday ?? 0)),
        spent: dinars(Number(f.spentThisMonth ?? f.spent30d ?? 0)),
        top: CATEGORY_NAMES[locale][String(f.topCategory ?? '')] ?? '-',
        tip: TIP_LINES[locale][String(f.tips ?? '').split(',')[0] ?? ''] ?? '',
      });
    } else {
      text = fill(REPLIES[topic][results.length > 0 ? 'found' : 'empty'][locale], { n: results.length });
    }

    for (const word of text.split(/(?<= )/)) {
      if (signal?.aborted) return;
      if (this.wordDelayMs > 0) await sleep(this.wordDelayMs);
      yield { type: 'text', delta: word };
    }
    if (topic !== 'budget') {
      for (const r of results) {
        yield {
          type: 'card',
          card: { title: r.title, subtitle: r.subtitle, action: { type: 'open', target: r.kind, id: r.id } },
        };
      }
    } else if (results[0]) {
      yield {
        type: 'card',
        card: { title: text.split('.')[0]!, action: { type: 'open', target: 'budget', id: results[0].id } },
      };
    }
    yield { type: 'done' };
  }
}
