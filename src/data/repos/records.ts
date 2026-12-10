/**
 * Personal records persistence. Each improvement is stored (so the history of
 * records can be shown); the current best is the maximum value per type.
 */
import { newId } from '@/domain/ids';
import { CELEBRATED_RECORDS, evaluateRecords, sessionExerciseRecords, type RecordEvaluation } from '@/domain/records';
import type { PersonalRecord, RecordType, WorkoutSession } from '@/domain/types';
import { bool, type Db } from '../db';
import { listSessions } from './sessions';

interface RecordRow {
  id: string;
  exercise_id: string;
  type: RecordType;
  value: number;
  reps: number | null;
  load: number | null;
  session_id: string;
  set_id: string | null;
  achieved_at: number;
  estimated: number;
}

const toRecord = (r: RecordRow): PersonalRecord => ({
  id: r.id,
  exerciseId: r.exercise_id,
  type: r.type,
  value: r.value,
  reps: r.reps,
  load: r.load,
  sessionId: r.session_id,
  setId: r.set_id,
  achievedAt: r.achieved_at,
  estimated: bool(r.estimated),
});

export async function currentBests(db: Db, exerciseId: string): Promise<Partial<Record<RecordType, number>>> {
  const rows = await db.all<{ type: RecordType; v: number }>(
    'SELECT type, MAX(value) AS v FROM personal_records WHERE exercise_id = ? GROUP BY type',
    [exerciseId],
  );
  return Object.fromEntries(rows.map((r) => [r.type, r.v]));
}

/** Best record of each type for an exercise. */
export async function bestRecords(db: Db, exerciseId: string): Promise<PersonalRecord[]> {
  const rows = await db.all<RecordRow>(
    `SELECT pr.* FROM personal_records pr
     WHERE pr.exercise_id = ? AND pr.value = (SELECT MAX(value) FROM personal_records p2 WHERE p2.exercise_id = pr.exercise_id AND p2.type = pr.type)
     GROUP BY pr.type ORDER BY pr.type`,
    [exerciseId],
  );
  return rows.map(toRecord);
}

/** Current best of every record type for every exercise (ties: earliest). */
export async function allBestRecords(db: Db): Promise<PersonalRecord[]> {
  const rows = await db.all<RecordRow>(
    `SELECT pr.* FROM personal_records pr
     JOIN (SELECT exercise_id, type, MAX(value) AS v FROM personal_records GROUP BY exercise_id, type) best
       ON best.exercise_id = pr.exercise_id AND best.type = pr.type AND best.v = pr.value
     ORDER BY pr.exercise_id, pr.type, pr.achieved_at`,
  );
  const seen = new Set<string>();
  const out: PersonalRecord[] = [];
  for (const r of rows.map(toRecord)) {
    const k = `${r.exerciseId}|${r.type}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

export async function recentRecords(db: Db, limit = 20): Promise<PersonalRecord[]> {
  return (await db.all<RecordRow>('SELECT * FROM personal_records ORDER BY achieved_at DESC LIMIT ?', [limit])).map(toRecord);
}

export async function sessionRecords(db: Db, sessionId: string): Promise<PersonalRecord[]> {
  return (await db.all<RecordRow>('SELECT * FROM personal_records WHERE session_id = ?', [sessionId])).map(toRecord);
}

async function insert(db: Db, ev: RecordEvaluation): Promise<void> {
  const c = ev.candidate;
  await db.run(
    `INSERT INTO personal_records (id, exercise_id, type, value, reps, load, session_id, set_id, achieved_at, estimated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), c.exerciseId, c.type, c.value, c.reps, c.load, c.sessionId, c.setId, c.achievedAt, c.estimated ? 1 : 0],
  );
}

/**
 * Evaluate and store records of a completed session. Returns every stored
 * evaluation: first values (baselines, `previous = null`) and improvements
 * (`improved = true`).
 */
export async function recordSession(db: Db, session: WorkoutSession): Promise<RecordEvaluation[]> {
  if (session.status !== 'completed') return [];
  return db.transaction(async (tx) => {
    await tx.run('DELETE FROM personal_records WHERE session_id = ?', [session.id]);
    const all: RecordEvaluation[] = [];
    // Merge exercises that appear several times in the same session.
    const byExercise = new Map<string, WorkoutSession['exercises']>();
    for (const e of session.exercises) byExercise.set(e.exerciseId, [...(byExercise.get(e.exerciseId) ?? []), e]);
    for (const [exerciseId, list] of byExercise) {
      const merged = { exerciseId, config: list[0].config, sets: list.flatMap((e) => e.sets) };
      const candidates = sessionExerciseRecords(merged, session.id, session.endedAt ?? session.startedAt);
      const evals = evaluateRecords(candidates, await currentBests(tx, exerciseId));
      for (const ev of evals) {
        await insert(tx, ev);
        all.push(ev);
      }
    }
    return all;
  });
}

/** Recompute the record history of some exercises from scratch (after edits/deletes). */
export async function rebuildRecords(db: Db, exerciseIds: string[]): Promise<void> {
  if (exerciseIds.length === 0) return;
  const sessions = (await listSessions(db, { statuses: ['completed'] })).sort((a, b) => a.startedAt - b.startedAt);
  await db.transaction(async (tx) => {
    for (const exerciseId of exerciseIds) {
      await tx.run('DELETE FROM personal_records WHERE exercise_id = ?', [exerciseId]);
      const best: Partial<Record<RecordType, number>> = {};
      for (const s of sessions) {
        const list = s.exercises.filter((e) => e.exerciseId === exerciseId);
        if (list.length === 0) continue;
        const merged = { exerciseId, config: list[0].config, sets: list.flatMap((e) => e.sets) };
        for (const ev of evaluateRecords(sessionExerciseRecords(merged, s.id, s.endedAt ?? s.startedAt), best)) {
          await insert(tx, ev);
          best[ev.candidate.type] = ev.candidate.value;
        }
      }
    }
  });
}

/**
 * Celebrated record improvements per session: stored values that beat an
 * earlier value of the same exercise and type (first values are baselines).
 */
export async function recordImprovementsBySession(db: Db): Promise<Map<string, number>> {
  const types = JSON.stringify(CELEBRATED_RECORDS);
  const rows = await db.all<{ session_id: string; n: number }>(
    `SELECT r.session_id, COUNT(*) AS n FROM personal_records r
     WHERE r.type IN (SELECT value FROM json_each(?))
       AND EXISTS (SELECT 1 FROM personal_records p
                   WHERE p.exercise_id = r.exercise_id AND p.type = r.type AND p.achieved_at < r.achieved_at)
     GROUP BY r.session_id`,
    [types],
  );
  return new Map(rows.map((r) => [r.session_id, r.n]));
}
