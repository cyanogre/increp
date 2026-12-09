import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import type { Db } from '@/data/db';
import { useApp } from '@/state/app';

/** Runs an async DB read and re-runs it whenever persisted data changes. */
export function useDbQuery<T>(fn: (db: Db) => Promise<T>, deps: DependencyList) {
  const db = useApp((s) => s.db);
  const revision = useApp((s) => s.revision);
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({ data: undefined, loading: true, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!db) return;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fnRef.current(db).then(
      (data) => alive && setState({ data, loading: false, error: null }),
      (error: unknown) => alive && setState((s) => ({ ...s, loading: false, error: error instanceof Error ? error : new Error(String(error)) })),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, revision, nonce, ...deps]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
