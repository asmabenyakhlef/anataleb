import { type ChecklistItem, type ProfileCompletion, type Student } from '@/data/schemas';

export interface CompletionFacts {
  hasParentLink: boolean;
  postCount: number;
}

/**
 * Progressive profile checklist shown as a ring on Home. Items depend on the needs the student picked,
 * so a student who only wants rides is never nagged about dietary preferences.
 */
export function computeCompletion(s: Student, facts: CompletionFacts): ProfileCompletion {
  const needs = new Set(s.needs);
  const items: ChecklistItem[] = [
    { key: 'needs', done: s.needs.length > 0 },
    { key: 'city', done: Boolean(s.city) },
  ];

  if (needs.has('rides')) {
    items.push({ key: 'home_city', done: Boolean(s.homeCity) });
    items.push({ key: 'car', done: s.onboardingCompleted });
  }
  if (needs.has('housing')) items.push({ key: 'living', done: Boolean(s.livesIn) });
  if (needs.has('food')) items.push({ key: 'dietary', done: s.dietary.length > 0 });
  if (needs.has('wallet')) {
    items.push({ key: 'budget', done: typeof s.monthlyBudget === 'number' && s.monthlyBudget > 0 });
    items.push({ key: 'parent_invite', done: facts.hasParentLink });
  }
  if (needs.has('pfe') || needs.has('study')) items.push({ key: 'skills', done: s.skills.length > 0 });

  items.push({ key: 'bio', done: Boolean(s.bio && s.bio.trim().length >= 10) });
  items.push({ key: 'first_post', done: facts.postCount > 0 });

  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), items };
}
