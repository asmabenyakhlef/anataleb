import { create } from 'zustand';

/** How long a sign-in lasts before the student must sign in again. */
export const SESSION_TTL_MS = 30 * 86_400_000;
const KEY = 'anataleb.session.v1';

export interface Session {
  /** Record id of the signed-in student. The only identity screens trust. */
  studentId: string;
  /** Public student ID (TN24-00001), for display. */
  sid: string;
  issuedAt: string;
  expiresAt: string;
}

/** expo-secure-store in the app, a Map in tests. */
export interface SessionStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Session>;
    return typeof s.studentId === 'string' &&
      typeof s.sid === 'string' &&
      typeof s.issuedAt === 'string' &&
      typeof s.expiresAt === 'string'
      ? (s as Session)
      : null;
  } catch {
    return null;
  }
}

export const isExpired = (s: Session, now: Date) => Date.parse(s.expiresAt) <= now.getTime();

export interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  session: Session | null;
  /** True once after a stored session turned out to be expired, so the welcome screen can say so. */
  expiredNotice: boolean;
  hydrate(): Promise<void>;
  signIn(student: { id: string; studentId: string }): Promise<void>;
  signOut(): Promise<void>;
  dismissExpiredNotice(): void;
}

export function createSessionStore(storage: SessionStorage, now: () => Date = () => new Date()) {
  return create<SessionState>((set) => ({
    status: 'loading',
    session: null,
    expiredNotice: false,

    async hydrate() {
      // Unreadable secure storage counts as signed out.
      const stored = await storage.get(KEY).then(parseSession, () => null);
      if (stored && isExpired(stored, now())) {
        await storage.remove(KEY).catch(() => undefined);
        set({ status: 'signedOut', session: null, expiredNotice: true });
      } else if (stored) {
        set({ status: 'signedIn', session: stored });
      } else {
        set({ status: 'signedOut', session: null });
      }
    },

    async signIn(student) {
      const issued = now();
      const session: Session = {
        studentId: student.id,
        sid: student.studentId,
        issuedAt: issued.toISOString(),
        expiresAt: new Date(issued.getTime() + SESSION_TTL_MS).toISOString(),
      };
      await storage.set(KEY, JSON.stringify(session));
      set({ status: 'signedIn', session, expiredNotice: false });
    },

    async signOut() {
      await storage.remove(KEY).catch(() => undefined);
      set({ status: 'signedOut', session: null });
    },

    dismissExpiredNotice() {
      set({ expiredNotice: false });
    },
  }));
}
