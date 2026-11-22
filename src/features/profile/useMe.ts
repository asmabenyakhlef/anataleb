import { useEffect, useState } from 'react';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type Me } from '@/data/schemas';
import { useSession } from '@/features/auth';

/**
 * The signed-in student and their profile checklist, kept fresh on every data change.
 * `undefined` while loading, `null` when signed out or when the session points to no student.
 */
export function useMe(): Me | null | undefined {
  const { repos } = useData();
  const version = useDataVersion();
  const studentId = useSession((s) => s.session?.studentId ?? null);
  // The value is tagged with the student it was loaded for: right after a sign-in the old
  // "signed out" null must read as loading, or the guards would treat it as a deleted student.
  const [state, setState] = useState<{ for: string; me: Me | null } | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    repos.students
      .getMe(studentId)
      .then((m) => alive && setState({ for: studentId, me: m }))
      .catch(() => alive && setState({ for: studentId, me: null }));
    return () => {
      alive = false;
    };
  }, [repos, studentId, version]);

  if (!studentId) return null;
  return state?.for === studentId ? state.me : undefined;
}
