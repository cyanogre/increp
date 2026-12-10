import { useMemo } from 'react';
import { recordImprovementsBySession } from '@/data/repos/records';
import { listSessions } from '@/data/repos/sessions';
import { buildCharacter, dayStamps } from '@/domain/rpg';
import { metaLookup, useLibrary } from '@/state/library';
import { useDbQuery } from '../hooks/useDbQuery';

/** Record improvements per session id, refreshed on data changes. */
export function useRecordCounts() {
  return useDbQuery((db) => recordImprovementsBySession(db), []);
}

/** The character derived from every completed session (see domain/rpg.ts). */
export function useCharacter() {
  const byId = useLibrary((s) => s.byId);
  const q = useDbQuery(async (db) => {
    const [sessions, records] = await Promise.all([listSessions(db, { statuses: ['completed'] }), recordImprovementsBySession(db)]);
    return { sessions, records };
  }, []);
  return useMemo(() => {
    if (!q.data) return null;
    const { sessions, records } = q.data;
    const recordsOf = (id: string) => records.get(id) ?? 0;
    return {
      sessions,
      recordsOf,
      character: buildCharacter(sessions, metaLookup(byId), recordsOf),
      stamps: dayStamps(sessions, recordsOf),
    };
  }, [q.data, byId]);
}
