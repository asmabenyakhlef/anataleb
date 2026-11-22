import { z } from 'zod';
import { zCity, zDateTime, zDietary, zId, zLang, zMillimes, zNeed, zStudentId } from './common';

export const zStudyLevel = z.enum(['licence', 'master', 'engineering', 'medicine', 'prep', 'doctorate']);

export const zStudent = z.object({
  id: zId,
  studentId: zStudentId,
  firstName: z.string(),
  lastName: z.string(),
  displayName: z.string(),
  avatarColor: z.string(),
  university: z.string(),
  faculty: z.string(),
  level: zStudyLevel,
  year: z.number().int().min(1).max(7),
  isFinalYear: z.boolean(),
  field: z.string().optional(),
  city: zCity,
  homeCity: zCity.optional(),
  livesIn: z.enum(['family', 'foyer', 'shared_house', 'studio']).optional(),
  hasCar: z.boolean(),
  needs: z.array(zNeed),
  dietary: z.array(zDietary),
  monthlyBudget: zMillimes.optional(),
  bio: z.string().max(280).optional(),
  skills: z.array(z.string()).default([]),
  language: zLang,
  onboardingCompleted: z.boolean(),
  verifiedAt: zDateTime.nullable(),
  createdAt: zDateTime,
  /** Login email. Only the student themself sees it. */
  email: z.email().optional(),
  /** YYYY-MM-DD */
  birthDate: z.string().optional(),
  /** Local photo URI from the image picker; initials are shown without it. */
  photoUri: z.string().nullable().optional(),
});
export type Student = z.infer<typeof zStudent>;

/** Fields the student can edit in Settings > Profile. */
export const zStudentUpdate = zStudent
  .pick({
    firstName: true,
    lastName: true,
    university: true,
    faculty: true,
    year: true,
    birthDate: true,
    photoUri: true,
    city: true,
    homeCity: true,
    livesIn: true,
    hasCar: true,
    needs: true,
    dietary: true,
    monthlyBudget: true,
    bio: true,
    skills: true,
    language: true,
    field: true,
  })
  .partial();
export type StudentUpdate = z.infer<typeof zStudentUpdate>;

/** Progressive profile checklist item, computed by the students repository. */
export const zChecklistItem = z.object({
  key: z.enum([
    'needs',
    'city',
    'home_city',
    'living',
    'car',
    'dietary',
    'budget',
    'bio',
    'skills',
    'parent_invite',
    'first_post',
  ]),
  done: z.boolean(),
});
export type ChecklistItem = z.infer<typeof zChecklistItem>;

export const zProfileCompletion = z.object({
  percent: z.number().min(0).max(100),
  items: z.array(zChecklistItem),
});
export type ProfileCompletion = z.infer<typeof zProfileCompletion>;

export const zMe = z.object({
  student: zStudent,
  completion: zProfileCompletion,
});
export type Me = z.infer<typeof zMe>;
