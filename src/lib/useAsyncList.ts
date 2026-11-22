import { useCallback, useEffect, useRef, useState } from 'react';
import { useDataVersion } from '@/data/DataProvider';
import { type Page } from '@/data/schemas';

export interface AsyncList<T> {
  /** null while the first page loads (show skeletons). */
  items: T[] | null;
  error: unknown;
  hasMore: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  refresh: () => void;
  loadMore: () => void;
  retry: () => void;
}

/**
 * Paged list over a repository call. Keeps every loaded page fresh: when local data changes (a like, a new
 * post) it silently reloads what is on screen, so the list never jumps back to page one.
 */
export function useAsyncList<T>(
  fetchPage: (limit: number) => Promise<Page<T>>,
  deps: readonly unknown[],
  pageSize = 15,
): AsyncList<T> {
  const version = useDataVersion();
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<T[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const request = useRef(0);

  const load = useCallback(
    async (count: number) => {
      const id = ++request.current;
      try {
        const page = await fetchRef.current(count * pageSize);
        if (id !== request.current) return;
        setItems(page.items);
        setHasMore(page.nextCursor !== null);
        setError(null);
      } catch (e) {
        if (id === request.current) setError(e);
      }
    },
    [pageSize],
  );

  // New query (filters changed): back to the first page with skeletons.
  useEffect(() => {
    setItems(null);
    setPages(1);
    void load(1);
  }, deps);

  // Data changed or more pages requested: reload in place.
  useEffect(() => {
    if (items === null) return;
    void load(pages).finally(() => setLoadingMore(false));
  }, [version, pages]);

  return {
    items,
    error,
    hasMore,
    refreshing,
    loadingMore,
    refresh: () => {
      setRefreshing(true);
      void load(pages).finally(() => setRefreshing(false));
    },
    loadMore: () => {
      if (!hasMore || loadingMore || items === null) return;
      setLoadingMore(true);
      setPages((p) => p + 1);
    },
    retry: () => {
      setItems(null);
      void load(pages);
    },
  };
}
