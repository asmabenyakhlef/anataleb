import { dayShiftMs, shiftDates } from './dates';
import { COLLECTION_NAMES, type CollectionName, type Collections, type DemoDataset } from './records';

/** Minimal async key-value API. AsyncStorage in the app, a Map in tests. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Saved changes are stored per collection under a versioned key. Bump a collection's version when its shape
 * changes: older saved rows are then ignored and the snapshot is used instead.
 */
const COLLECTION_VERSIONS: Partial<Record<CollectionName, number>> = {
  merchants: 2,
  wallets: 2,
  transactions: 2,
};
const keyOf = (name: CollectionName) => `anataleb:db:v${COLLECTION_VERSIONS[name] ?? 1}:${name}`;
const SAVE_DELAY_MS = 300;

interface Persisted {
  /** Date shift that was applied to `rows` when they were saved. */
  shiftMs: number;
  rows: unknown[];
}

function readPersisted(raw: string | null): Persisted | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Persisted;
    return typeof p.shiftMs === 'number' && Array.isArray(p.rows) ? p : null;
  } catch {
    return null;
  }
}

/**
 * The app's local database: the committed demo snapshot plus the user's changes.
 *
 * - On open, every date is shifted by (today - snapshot anchor) so the demo always looks current.
 * - A changed collection is saved whole to the key-value store (debounced), with the shift it was saved at.
 *   On the next open it is re-shifted by the difference, so the whole demo world moves forward together.
 * - `reset()` drops all saved changes and reloads the snapshot.
 */
export class LocalDb {
  private data: Collections;
  private dirty = new Set<CollectionName>();
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private _version = 0;

  private constructor(
    private readonly store: KeyValueStore,
    private readonly base: DemoDataset,
    private shiftMs: number,
    data: Collections,
  ) {
    this.data = data;
  }

  static async open(store: KeyValueStore, base: DemoDataset, now: Date = new Date()): Promise<LocalDb> {
    const shiftMs = dayShiftMs(base.anchor, now);
    const data = {} as Record<CollectionName, unknown[]>;
    for (const name of COLLECTION_NAMES) {
      const saved = readPersisted(await store.getItem(keyOf(name)));
      data[name] = saved
        ? shiftDates(saved.rows, shiftMs - saved.shiftMs)
        : settleTimestamps(shiftDates(base[name], shiftMs), now);
    }
    return new LocalDb(store, base, shiftMs, data as unknown as Collections);
  }

  /** Increments on every change; UI subscribes to re-render. */
  get version(): number {
    return this._version;
  }

  all<C extends CollectionName>(name: C): Collections[C] {
    return this.data[name];
  }

  /** Replace a collection with the result of `fn`. Never mutate the arrays returned by `all()`. */
  update<C extends CollectionName>(name: C, fn: (rows: Collections[C]) => Collections[C]): void {
    this.data[name] = fn(this.data[name]);
    this.dirty.add(name);
    this.changed();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), SAVE_DELAY_MS);
  }

  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const names = [...this.dirty];
    this.dirty.clear();
    await Promise.all(
      names.map((name) =>
        this.store.setItem(keyOf(name), JSON.stringify({ shiftMs: this.shiftMs, rows: this.data[name] })),
      ),
    );
  }

  /** Forget every local change and reload the snapshot, shifted to `now`. */
  async reset(now: Date = new Date()): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dirty.clear();
    await Promise.all(COLLECTION_NAMES.map((name) => this.store.removeItem(keyOf(name))));
    this.shiftMs = dayShiftMs(this.base.anchor, now);
    const data = {} as Record<CollectionName, unknown[]>;
    for (const name of COLLECTION_NAMES)
      data[name] = settleTimestamps(shiftDates(this.base[name], this.shiftMs), now);
    this.data = data as unknown as Collections;
    this.changed();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed() {
    this._version++;
    for (const l of this.listeners) l();
  }
}

/**
 * The snapshot dates some of "today's" records late in the day. Shifted to a morning they would be in the
 * future ("posted in 5 h"). Moves every future createdAt/updatedAt to just before `now`, keeping their order.
 * Event dates (departures, deadlines…) are left alone: those are meant to be in the future.
 */
function settleTimestamps(rows: unknown[], now: Date): unknown[] {
  const nowMs = now.getTime();
  const latest = { createdAt: nowMs, updatedAt: nowMs };
  for (const r of rows as Record<string, unknown>[]) {
    for (const key of ['createdAt', 'updatedAt'] as const) {
      const v = typeof r[key] === 'string' ? Date.parse(r[key] as string) : NaN;
      if (v > latest[key]) latest[key] = v;
    }
  }
  if (latest.createdAt === nowMs && latest.updatedAt === nowMs) return rows;
  return (rows as Record<string, unknown>[]).map((r) => {
    const out = { ...r };
    for (const key of ['createdAt', 'updatedAt'] as const) {
      const v = typeof r[key] === 'string' ? Date.parse(r[key] as string) : NaN;
      if (v > nowMs) out[key] = new Date(nowMs - 60_000 - (latest[key] - v)).toISOString();
    }
    return out;
  });
}

/** In-memory store for tests and as a fallback when device storage is unavailable. */
export class MemoryStore implements KeyValueStore {
  readonly map = new Map<string, string>();
  async getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  async removeItem(key: string) {
    this.map.delete(key);
  }
}
