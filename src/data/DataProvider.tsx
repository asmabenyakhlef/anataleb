import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { deviceStore } from '@/lib/storage';
import { LocalDb, MemoryStore } from './db';
import { demoData } from './demo-data';
import { createLocalRepositories } from './repositories/local';
import { type Repositories } from './repositories/types';

interface DataContextValue {
  db: LocalDb;
  repos: Repositories;
  /** Forget every local change and reload the demo snapshot. */
  resetDemoData: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

/** Opens the local database. Children render only once it is ready (the splash screen covers the wait). */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<LocalDb | null>(null);

  useEffect(() => {
    let cancelled = false;
    LocalDb.open(deviceStore, demoData)
      // Device storage unreadable: run on the snapshot in memory rather than not at all.
      .catch(() => LocalDb.open(new MemoryStore(), demoData))
      .then((opened) => {
        if (!cancelled) setDb(opened);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<DataContextValue | null>(
    () => (db ? { db, repos: createLocalRepositories(db), resetDemoData: () => db.reset() } : null),
    [db],
  );

  if (!value) return null;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}

/** Re-renders the caller whenever local data changes. Use the returned version as an effect dependency. */
export function useDataVersion(): number {
  const { db } = useData();
  return useSyncExternalStore(
    (cb) => db.subscribe(cb),
    () => db.version,
  );
}
