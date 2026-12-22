import { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeScrollEvent } from 'react-native';

/** Rows per screen-sized page of a list. */
export const PAGE_SIZE = 20;

/**
 * The most rows Supabase returns for one request (the project's API "max rows"). A request for more is
 * silently cut short, so anything that needs every row reads it in pages this size.
 */
const SERVER_MAX_ROWS = 1000;

type Result<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads every row of a query, a page at a time. `page(from, to)` must return the query with
 * `.range(from, to)` and a stable `.order(...)`, or pages can overlap or skip rows.
 */
export async function fetchAll<T>(page: (from: number, to: number) => Result<T>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += SERVER_MAX_ROWS) {
    const { data, error } = await page(from, from + SERVER_MAX_ROWS - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < SERVER_MAX_ROWS) return out;
  }
}

/** Splits a long list of ids into chunks short enough for one `.in(...)` filter in a URL. */
export function chunks<T>(list: T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** True when a scroll view is within `px` of its end: time to load the next page. */
export function nearEnd({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent, px = 600) {
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - px;
}

/**
 * One page: the rows to show, or `{ items, fetched }` when some fetched rows were dropped (e.g. hidden
 * profiles), so paging still advances by what the server returned and doesn't stop early.
 */
export type Page<T> = T[] | { items: T[]; fetched: number };

export type Paged<T> = {
  /** Everything loaded so far; null until the first page arrives. */
  items: T[] | null;
  error: string | null;
  loading: boolean;
  /** No more pages. */
  done: boolean;
  /** Loads the next page (ignored while one is loading or when done). */
  loadMore: () => void;
  /** Starts over from the first page, keeping what's on screen until it arrives. */
  refresh: () => void;
  /** True while refresh() runs: drives pull to refresh. */
  refreshing: boolean;
  /** Edits the loaded list in place, e.g. after adding or deleting a row. */
  setItems: (update: (items: T[]) => T[]) => void;
};

/**
 * An infinitely scrolling list. `fetchPage(offset, limit)` loads one page; pass a memoized function
 * (useCallback) — a new one starts the list over. Pass null to wait (e.g. until signed in).
 * Rows are de-duplicated by `keyOf`, so a row added at the top doesn't show twice when pages shift.
 */
export function usePaged<T>(
  fetchPage: ((offset: number, limit: number) => Promise<Page<T>>) | null,
  keyOf: (item: T) => string,
  { limit = PAGE_SIZE, delay = 0 }: { limit?: number; delay?: number } = {},
): Paged<T> {
  const [items, setItemsState] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Bumped on every restart so answers to an older list are dropped.
  const gen = useRef(0);
  const busy = useRef(false);
  const offset = useRef(0);
  const keyRef = useRef(keyOf);
  useEffect(() => {
    keyRef.current = keyOf;
  });

  // A new fetchPage (new query, user, filter…) starts the list over: clear it during render.
  const [source, setSource] = useState(() => fetchPage);
  if (source !== fetchPage) {
    setSource(() => fetchPage);
    setItemsState(null);
    setLoading(false);
    setRefreshing(false);
    setDone(false);
    setError(null);
  }

  const load = useCallback(
    (reset: boolean) => {
      if (!fetchPage) return;
      if (!reset && busy.current) return;
      const g = reset ? ++gen.current : gen.current;
      const from = reset ? 0 : offset.current;
      busy.current = true;
      setLoading(true);
      fetchPage(from, limit)
        .then((result) => {
          if (g !== gen.current) return;
          const page = Array.isArray(result) ? result : result.items;
          const fetched = Array.isArray(result) ? result.length : result.fetched;
          offset.current = from + fetched;
          setDone(fetched < limit);
          setError(null);
          setItemsState((prev) => {
            const base = reset || !prev ? [] : prev;
            const seen = new Set(base.map((x) => keyRef.current(x)));
            return [...base, ...page.filter((x) => !seen.has(keyRef.current(x)))];
          });
        })
        .catch((e: unknown) => g === gen.current && setError(e instanceof Error ? e.message : String(e)))
        .finally(() => {
          if (g !== gen.current) return;
          busy.current = false;
          setLoading(false);
          setRefreshing(false);
        });
    },
    [fetchPage, limit],
  );

  // …then load its first page.
  useEffect(() => {
    gen.current++;
    busy.current = false;
    offset.current = 0;
    if (!fetchPage) return;
    const t = setTimeout(() => load(true), delay);
    return () => clearTimeout(t);
  }, [fetchPage, load, delay]);

  const loadMore = useCallback(() => {
    if (!done && !error) load(false);
  }, [done, error, load]);
  const refresh = useCallback(() => {
    if (!fetchPage) return;
    setRefreshing(true);
    load(true);
  }, [fetchPage, load]);
  const setItems = useCallback((update: (items: T[]) => T[]) => setItemsState((prev) => update(prev ?? [])), []);

  return { items, error, loading, done, loadMore, refresh, refreshing, setItems };
}

/** Shows a growing slice of a list that's already in memory, `step` more each time you near the end. */
export function useRevealed<T>(list: T[], step = 24, resetKey?: unknown) {
  const [count, setCount] = useState(step);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setCount(step);
  }
  const more = useCallback(() => setCount((c) => c + step), [step]);
  return { shown: list.slice(0, count), more, hasMore: count < list.length };
}
