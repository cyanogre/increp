import { loadPrograms } from '@/data/repos/programs';
import { listSessions } from '@/data/repos/sessions';
import { useDbQuery } from '../hooks/useDbQuery';

/** Completed sessions (newest first) and the active program, refreshed on data changes. */
export function useProgressData() {
  return useDbQuery(async (db) => {
    const [sessions, active] = await Promise.all([listSessions(db, { statuses: ['completed'] }), loadPrograms(db, { statuses: ['active'] })]);
    return { sessions, program: active[0] ?? null };
  }, []);
}
