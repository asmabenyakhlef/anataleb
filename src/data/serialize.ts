/** Record (stored shape) -> domain type (what screens use). */
import { type CompanyRecord, type ConversationRecord, type PostRecord, type StudentRecord } from './records';
import {
  type Author,
  type Conversation,
  type PfeOffer,
  type Post,
  type PostContent,
  type Student,
} from './schemas';

export const displayNameOf = (s: Pick<StudentRecord, 'firstName' | 'lastName'>) =>
  `${s.firstName} ${s.lastName.charAt(0)}.`;

export function toStudent(r: StudentRecord): Student {
  return {
    id: r.id,
    studentId: r.studentId,
    firstName: r.firstName,
    lastName: r.lastName,
    displayName: displayNameOf(r),
    avatarColor: r.avatarColor,
    university: r.university,
    faculty: r.faculty,
    level: r.level,
    year: r.year,
    isFinalYear: r.isFinalYear,
    field: r.field,
    city: r.city,
    homeCity: r.homeCity,
    livesIn: r.livesIn,
    hasCar: r.hasCar,
    needs: r.needs,
    dietary: r.dietary,
    monthlyBudget: r.monthlyBudget,
    bio: r.bio,
    skills: r.skills,
    language: r.language,
    onboardingCompleted: r.onboardingCompleted,
    verifiedAt: r.verifiedAt,
    createdAt: r.createdAt,
    email: r.email,
    birthDate: r.birthDate,
    photoUri: r.photoUri,
  };
}

/** Public, minimal view of a student. Never exposes the student ID or card code. */
export function toAuthor(r: StudentRecord): Author {
  return {
    id: r.id,
    displayName: displayNameOf(r),
    avatarColor: r.avatarColor,
    university: r.university,
    faculty: r.faculty,
    verified: Boolean(r.verifiedAt),
    photoUri: r.photoUri,
  };
}

/** `viewerId` fills likedByMe / savedByMe; without it they stay undefined. */
export function toPost(r: PostRecord, author: Author, viewer?: StudentRecord): Post {
  return {
    id: r.id,
    author,
    title: r.title,
    body: r.body,
    city: r.city,
    university: r.university,
    photos: r.photos,
    likeCount: r.likedBy.length,
    likedByMe: viewer ? r.likedBy.includes(viewer.id) : undefined,
    commentCount: r.commentCount,
    saveCount: r.saveCount,
    savedByMe: viewer ? viewer.savedPostIds.includes(r.id) : undefined,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    ...({ type: r.type, details: r.details } as PostContent),
  };
}

export function toConversation(r: ConversationRecord, viewerId: string, unreadCount: number): Conversation {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    participantIds: r.participantIds,
    postId: r.postId,
    studyGroupId: r.studyGroupId,
    lastMessageAt: r.lastMessageAt,
    lastMessagePreview: r.lastMessagePreview,
    unreadCount: viewerId ? unreadCount : undefined,
    createdAt: r.createdAt,
  };
}

export function toPfeOffer(r: Omit<PfeOffer, 'company'>, company?: CompanyRecord): PfeOffer {
  return {
    ...r,
    company: company && {
      id: company.id,
      name: company.name,
      city: company.city,
      logoColor: company.logoColor,
      size: company.size,
    },
  };
}
