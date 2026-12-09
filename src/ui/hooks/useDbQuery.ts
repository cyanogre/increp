import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DependencyList } from 'react';
import type { Db } from '@/data/db';
import { useApp } from '@/state/app';

interface QueryResult<T> {
  key: readonly unknown[];
  data: T | undefined;
  error: Error | null;
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * Runs an async DB read and re-runs it whenever persisted data changes
 * (`revision`), the dependencies change or `reload()` is called. While a new
 * read is in flight the previous data stays visible (no flicker) and
 * `loading` is true. Pass `{ live: false }` to ignore data changes.
 */
export function useDbQuery<T>(fn: (db: Db) => Promise<T>, deps: DependencyList, opts: { live?: boolean } = {}) {
  const db = useApp((s) => s.db);
  const appRevision = useApp((s) => s.revision);
  // `live: false` reads once per dependency change (snapshots, e.g. "before" values).
  const revision = opts.live === false ? 0 : appRevision;
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<QueryResult<T> | null>(null);
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const key = [db, revision, nonce, ...deps];
  useEffect(() => {
    if (!db) return;
    let alive = true;
    const k = key;
    fnRef.current(db).then(
      (data) => alive && setResult({ key: k, data, error: null }),
      (error: unknown) => alive && setResult({ key: k, data: undefined, error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      alive = false;
    };
    // The key spreads the caller's dependency list, like useEffect itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, key);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const fresh = result != null && sameKey(result.key, key);
  return { data: result?.data, loading: !fresh, error: result?.error ?? null, reload };
}
