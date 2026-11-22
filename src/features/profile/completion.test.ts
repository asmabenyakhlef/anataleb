import { describe, expect, it } from 'vitest';
import { type Student } from '@/data/schemas';
import { computeCompletion } from './completion';

const base: Student = {
  id: '64b000000000000000000001',
  studentId: 'TN24-00001',
  firstName: 'Test',
  lastName: 'Student',
  displayName: 'Test S.',
  avatarColor: '#526984',
  university: 'US',
  faculty: 'ENISO',
  level: 'engineering',
  year: 3,
  isFinalYear: true,
  city: 'Sousse',
  hasCar: false,
  needs: [],
  dietary: [],
  skills: [],
  language: 'ar',
  onboardingCompleted: false,
  verifiedAt: null,
  createdAt: '2026-11-22T10:00:00.000Z',
};

describe('profile completion', () => {
  it('only asks for what the picked needs require', () => {
    const rides = computeCompletion({ ...base, needs: ['rides'] }, { hasParentLink: false, postCount: 0 });
    const keys = rides.items.map((i) => i.key);
    expect(keys).toContain('home_city');
    expect(keys).not.toContain('dietary');
    expect(keys).not.toContain('parent_invite');
  });

  it('reaches 100 when everything is filled', () => {
    const full = computeCompletion(
      {
        ...base,
        needs: ['rides', 'food', 'housing', 'wallet', 'pfe'],
        homeCity: 'Tunis',
        livesIn: 'foyer',
        dietary: ['halal'],
        monthlyBudget: 300_000,
        skills: ['React'],
        bio: 'Final-year software engineering student.',
        onboardingCompleted: true,
      },
      { hasParentLink: true, postCount: 2 },
    );
    expect(full.percent).toBe(100);
  });

  it('starts low for a brand-new student', () => {
    const fresh = computeCompletion(base, { hasParentLink: false, postCount: 0 });
    expect(fresh.percent).toBeLessThan(50);
  });
});
