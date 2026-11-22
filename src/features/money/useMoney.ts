import { useCallback, useEffect, useMemo, useState } from 'react';
import { useData, useDataVersion } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { useMe } from '@/features/profile/useMe';
import { applyDueAllowances } from './actions';
import { loadMoney, type MoneySnapshot, type MoneySummary, summarize } from './summary';

export type MoneyState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  /** Signed in, but no wallet yet: show the new-student setup. */
  | { status: 'none' }
  | { status: 'ready'; snapshot: MoneySnapshot; summary: MoneySummary };

/**
 * The signed-in student's money, refreshed on every local data change. Allowances that are due are added
 * once when the hook mounts (the header pill mounts it on every tab).
 */
export function useMoney() {
  const { repos } = useData();
  const version = useDataVersion();
  const studentId = useSession((s) => s.session?.studentId ?? null);
  const hasCar = useMe()?.student.hasCar ?? false;
  const [snapshot, setSnapshot] = useState<{ for: string; value: MoneySnapshot | null } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    void applyDueAllowances(repos, studentId).catch(() => undefined);
  }, [repos, studentId]);

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    loadMoney(repos, studentId)
      .then((value) => {
        if (!alive) return;
        setSnapshot({ for: studentId, value });
        setError(null);
      })
      .catch((e: unknown) => alive && setError(e))
      .finally(() => alive && setRefreshing(false));
    return () => {
      alive = false;
    };
  }, [repos, studentId, version, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);
  const refresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((n) => n + 1);
  }, []);

  const current = snapshot?.for === studentId ? snapshot.value : undefined;
  const summary = useMemo(
    () => (current ? summarize(current, new Date(), { hasCar }) : null),
    [current, hasCar],
  );

  let state: MoneyState;
  if (error && current === undefined) state = { status: 'error', error };
  else if (current === undefined) state = { status: 'loading' };
  else if (current === null) state = { status: 'none' };
  else state = { status: 'ready', snapshot: current, summary: summary! };

  return { state, studentId, retry, refresh, refreshing };
}
