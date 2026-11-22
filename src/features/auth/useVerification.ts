import { useEffect, useState } from 'react';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type Verification } from '@/data/schemas';
import { useSession } from './index';

/**
 * The signed-in student's verification request. `undefined` while loading, `null` when signed out.
 * Refreshes on every local data change, and every `pollMs` when given (a remote admin would change it
 * without a local data event).
 */
export function useVerification(pollMs?: number): Verification | null | undefined {
  const { repos } = useData();
  const version = useDataVersion();
  const studentId = useSession((s) => s.session?.studentId ?? null);
  // Tagged with the student it belongs to, so a value from before a sign-in reads as loading.
  const [state, setState] = useState<{ for: string; value: Verification | null } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!pollMs) return;
    const id = setInterval(() => setTick((n) => n + 1), pollMs);
    return () => clearInterval(id);
  }, [pollMs]);

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    repos.verification
      .getForStudent(studentId)
      .then((v) => alive && setState({ for: studentId, value: v }))
      .catch(() => alive && setState({ for: studentId, value: null }));
    return () => {
      alive = false;
    };
  }, [repos, studentId, version, tick]);

  if (!studentId) return null;
  return state?.for === studentId ? state.value : undefined;
}

/** Where a signed-in student belongs, by verification status. */
export function verificationRoute(v: Verification): '/verify' | '/verify/pending' | '/verify/result' | null {
  if (v.status === 'unverified') return '/verify';
  if (v.status === 'pending') return '/verify/pending';
  if (v.status === 'rejected' || !v.acknowledged) return '/verify/result';
  return null;
}
