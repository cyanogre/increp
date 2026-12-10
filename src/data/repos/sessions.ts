/**
 * Workout sessions: autosave after every action, crash recovery, history.
 *
 * `saveSession` writes the full session (≈ dozens of rows) inside a single
 * transaction, so the stored state is always a consistent snapshot of the
 * last action — never half an update.
 */
import { sanitizeSetConfiguration } from '@/domain/ladder';
import type { HistoryEntry } from '@/domain/progression';
import type { SessionExercise, SessionSet, SessionStatus, WorkoutSession } from '@/domain/types';
import { bool, int, json, type Db } from '../db';

interface SessionRow {
  id: string;
  program_id: string | null;
  program_day_id: string | null;
  program_week: number | null;
  name: string;
  status: SessionStatus;
  started_at: number;
  ended_at: number | null;
  paused_at: number | null;
  paused_total_ms: number;
  current_exercise_index: number;
  rest_started_at: number | null;
  rest_ends_at: number | null;
  rest_after_set_id: string | null;
  notes: string;
  session_rpe: number | null;
  updated_at: number;
}

interface SeRow {
  id: string;
  session_id: string;
  position: number;
  exercise_id: string;
  exercise_name: string;
  program_exercise_id: string | null;
  config_snapshot: string;
  substituted_from: string | null;
  circuit: string | null;
  status: SessionExercise['status'];
  notes: string;
}

interface SetRow {
  id: string;
  session_exercise_id: string;
  position: number;
  kind: 'warmup' | 'work';
  planned_reps: number;
  planned_load: number | null;
  planned_rir: number | null;
  planned_rest: number;
  actual_reps: number | null;
  actual_load: number | null;
  actual_rir: number | null;
  status: SessionSet['status'];
  modified: number;
  added: number;
  pain: number;
  completed_at: number | null;
}

export async function saveSession(db: Db, s: WorkoutSession): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO workout_sessions (id, program_id, program_day_id, program_week, name, status, started_at, ended_at,
         paused_at, paused_total_ms, current_exercise_index, rest_started_at, rest_ends_at, rest_after_set_id, notes,
         session_rpe, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET program_id = excluded.program_id, program_day_id = excluded.program_day_id,
         program_week = excluded.program_week, name = excluded.name, status = excluded.status,
         started_at = excluded.started_at, ended_at = excluded.ended_at, paused_at = excluded.paused_at,
         paused_total_ms = excluded.paused_total_ms, current_exercise_index = excluded.current_exercise_index,
         rest_started_at = excluded.rest_started_at, rest_ends_at = excluded.rest_ends_at,
         rest_after_set_id = excluded.rest_after_set_id, notes = excluded.notes, session_rpe = excluded.session_rpe,
         updated_at = excluded.updated_at`,
      [
        s.id,
        s.programId,
        s.programDayId,
        s.programWeek,
        s.name,
        s.status,
        s.startedAt,
        s.endedAt,
        s.pausedAt,
        s.pausedTotalMs,
        s.currentExerciseIndex,
        s.rest?.startedAt ?? null,
        s.rest?.endsAt ?? null,
        s.rest?.afterSetId ?? null,
        s.notes,
        s.sessionRpe,
        s.updatedAt,
      ],
    );
    const exIds = s.exercises.map((e) => e.id);
    await tx.run(
      'DELETE FROM session_exercises WHERE session_id = ? AND id NOT IN (SELECT value FROM json_each(?))',
      [s.id, JSON.stringify(exIds)],
    );
    for (const [pos, e] of s.exercises.entries()) {
      await tx.run(
        `INSERT INTO session_exercises (id, session_id, position, exercise_id, exercise_name, program_exercise_id,
           config_snapshot, substituted_from, status, notes, circuit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET position = excluded.position, exercise_id = excluded.exercise_id,
           exercise_name = excluded.exercise_name, program_exercise_id = excluded.program_exercise_id,
           config_snapshot = excluded.config_snapshot, substituted_from = excluded.substituted_from,
           status = excluded.status, notes = excluded.notes, circuit = excluded.circuit`,
        [
          e.id,
          s.id,
          pos,
          e.exerciseId,
          e.exerciseName,
          e.programExerciseId,
          JSON.stringify(e.config),
          e.substitutedFrom,
          e.status,
          e.notes,
          e.circuit ?? null,
        ],
      );
      await tx.run(
        'DELETE FROM set_results WHERE session_exercise_id = ? AND id NOT IN (SELECT value FROM json_each(?))',
        [e.id, JSON.stringify(e.sets.map((x) => x.id))],
      );
      for (const [spos, st] of e.sets.entries()) {
        await tx.run(
          `INSERT INTO set_results (id, session_exercise_id, position, kind, planned_reps, planned_load, planned_rir,
             planned_rest, actual_reps, actual_load, actual_rir, status, modified, added, pain, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET session_exercise_id = excluded.session_exercise_id, position = excluded.position,
             kind = excluded.kind, planned_reps = excluded.planned_reps, planned_load = excluded.planned_load,
             planned_rir = excluded.planned_rir, planned_rest = excluded.planned_rest, actual_reps = excluded.actual_reps,
             actual_load = excluded.actual_load, actual_rir = excluded.actual_rir, status = excluded.status,
             modified = excluded.modified, added = excluded.added, pain = excluded.pain, completed_at = excluded.completed_at`,
          [
            st.id,
            e.id,
            spos,
            st.kind,
            st.planned.reps,
            st.planned.load,
            st.planned.rir,
            st.planned.restSeconds,
            st.actual.reps,
            st.actual.load,
            st.actual.rir,
            st.status,
            int(st.modified),
            int(st.added),
            int(st.pain),
            st.completedAt,
          ],
        );
      }
    }
  });
}

function assemble(rows: SessionRow[], exRows: SeRow[], setRows: SetRow[]): WorkoutSession[] {
  const sets = new Map<string, SessionSet[]>();
  for (const r of setRows) {
    const list = sets.get(r.session_exercise_id) ?? [];
    list.push({
      id: r.id,
      kind: r.kind,
      planned: { reps: r.planned_reps, load: r.planned_load, rir: r.planned_rir, restSeconds: r.planned_rest },
      actual: { reps: r.actual_reps, load: r.actual_load, rir: r.actual_rir },
      status: r.status,
      modified: bool(r.modified),
      added: bool(r.added),
      pain: bool(r.pain),
      completedAt: r.completed_at,
    });
    sets.set(r.session_exercise_id, list);
  }
  const exs = new Map<string, SessionExercise[]>();
  for (const r of exRows) {
    const list = exs.get(r.session_id) ?? [];
    list.push({
      id: r.id,
      exerciseId: r.exercise_id,
      exerciseName: r.exercise_name,
      programExerciseId: r.program_exercise_id,
      config: sanitizeSetConfiguration(json(r.config_snapshot, {})),
      substitutedFrom: r.substituted_from,
      circuit: r.circuit ?? null,
      status: r.status,
      notes: r.notes,
      sets: sets.get(r.id) ?? [],
    });
    exs.set(r.session_id, list);
  }
  return rows.map((r) => ({
    id: r.id,
    programId: r.program_id,
    programDayId: r.program_day_id,
    programWeek: r.program_week,
    name: r.name,
    status: r.status,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    pausedAt: r.paused_at,
    pausedTotalMs: r.paused_total_ms,
    currentExerciseIndex: r.current_exercise_index,
    rest:
      r.rest_ends_at != null && r.rest_started_at != null
        ? { startedAt: r.rest_started_at, endsAt: r.rest_ends_at, afterSetId: r.rest_after_set_id }
        : null,
    notes: r.notes,
    sessionRpe: r.session_rpe,
    exercises: exs.get(r.id) ?? [],
    updatedAt: r.updated_at,
  }));
}

async function loadByRows(db: Db, rows: SessionRow[]): Promise<WorkoutSession[]> {
  if (rows.length === 0) return [];
  const ids = JSON.stringify(rows.map((r) => r.id));
  const exRows = await db.all<SeRow>(
    'SELECT * FROM session_exercises WHERE session_id IN (SELECT value FROM json_each(?)) ORDER BY session_id, position',
    [ids],
  );
  const setRows = exRows.length
    ? await db.all<SetRow>(
        `SELECT sr.* FROM set_results sr JOIN session_exercises se ON se.id = sr.session_exercise_id
         WHERE se.session_id IN (SELECT value FROM json_each(?)) ORDER BY sr.session_exercise_id, sr.position`,
        [ids],
      )
    : [];
  return assemble(rows, exRows, setRows);
}

export async function loadSession(db: Db, id: string): Promise<WorkoutSession | null> {
  const rows = await db.all<SessionRow>('SELECT * FROM workout_sessions WHERE id = ?', [id]);
  return (await loadByRows(db, rows))[0] ?? null;
}

/** The interrupted session to resume, if any (most recent first). */
export async function getOpenSession(db: Db): Promise<WorkoutSession | null> {
  const rows = await db.all<SessionRow>(
    "SELECT * FROM workout_sessions WHERE status IN ('active','paused') ORDER BY updated_at DESC LIMIT 1",
  );
  return (await loadByRows(db, rows))[0] ?? null;
}

export async function listSessions(
  db: Db,
  opts: { from?: number; to?: number; statuses?: SessionStatus[]; limit?: number; programId?: string } = {},
): Promise<WorkoutSession[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  where.push('status IN (SELECT value FROM json_each(?))');
  params.push(JSON.stringify(opts.statuses ?? ['completed']));
  if (opts.from != null) {
    where.push('started_at >= ?');
    params.push(opts.from);
  }
  if (opts.to != null) {
    where.push('started_at <= ?');
    params.push(opts.to);
  }
  if (opts.programId) {
    where.push('program_id = ?');
    params.push(opts.programId);
  }
  const rows = await db.all<SessionRow>(
    `SELECT * FROM workout_sessions WHERE ${where.join(' AND ')} ORDER BY started_at DESC ${opts.limit ? `LIMIT ${Math.max(1, Math.floor(opts.limit))}` : ''}`,
    params,
  );
  return loadByRows(db, rows);
}

/**
 * The latest completed session equivalent to `s` (same program day) that
 * started before it. Free workouts have no equivalent.
 */
export async function previousEquivalentSession(
  db: Db,
  s: Pick<WorkoutSession, 'id' | 'programDayId' | 'startedAt'>,
): Promise<WorkoutSession | null> {
  if (!s.programDayId) return null;
  const rows = await db.all<SessionRow>(
    `SELECT * FROM workout_sessions WHERE program_day_id = ? AND status = 'completed' AND id <> ? AND started_at < ?
     ORDER BY started_at DESC LIMIT 1`,
    [s.programDayId, s.id, s.startedAt],
  );
  return (await loadByRows(db, rows))[0] ?? null;
}

export async function deleteSession(db: Db, id: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    const exIds = (
      await tx.all<{ exercise_id: string }>('SELECT DISTINCT exercise_id FROM session_exercises WHERE session_id = ?', [id])
    ).map((r) => r.exercise_id);
    await tx.run('DELETE FROM workout_sessions WHERE id = ?', [id]);
    await tx.run('DELETE FROM personal_records WHERE session_id = ?', [id]);
    await tx.run("UPDATE progression_recommendations SET status = 'expired' WHERE session_id = ? AND status = 'pending'", [id]);
    return exIds;
  });
}

/**
 * History of one exercise for the progression engine, most recent first.
 * When `programExerciseId` is given, only sessions of that program slot count
 * (equivalent sessions); otherwise any completed session with the exercise.
 */
export async function exerciseHistory(
  db: Db,
  exerciseId: string,
  opts: { programExerciseId?: string | null; limit?: number } = {},
): Promise<HistoryEntry[]> {
  const params: (string | number)[] = [exerciseId];
  let extra = '';
  if (opts.programExerciseId) {
    extra = 'AND se.program_exercise_id = ?';
    params.push(opts.programExerciseId);
  }
  const rows = await db.all<SeRow & { started_at: number; session_rpe: number | null }>(
    `SELECT se.*, ws.started_at, ws.session_rpe FROM session_exercises se
     JOIN workout_sessions ws ON ws.id = se.session_id
     WHERE se.exercise_id = ? ${extra} AND ws.status = 'completed'
     ORDER BY ws.started_at DESC LIMIT ?`,
    [...params, opts.limit ?? 6],
  );
  if (rows.length === 0) return [];
  const setRows = await db.all<SetRow>(
    'SELECT * FROM set_results WHERE session_exercise_id IN (SELECT value FROM json_each(?)) ORDER BY position',
    [JSON.stringify(rows.map((r) => r.id))],
  );
  const sessions = assemble(
    rows.map((r) => ({
      id: r.id,
      program_id: null,
      program_day_id: null,
      program_week: null,
      name: '',
      status: 'completed' as const,
      started_at: r.started_at,
      ended_at: null,
      paused_at: null,
      paused_total_ms: 0,
      current_exercise_index: 0,
      rest_started_at: null,
      rest_ends_at: null,
      rest_after_set_id: null,
      notes: '',
      session_rpe: r.session_rpe,
      updated_at: r.started_at,
    })),
    rows.map((r) => ({ ...r, session_id: r.id })),
    setRows,
  );
  return sessions.map((s, i) => ({
    sessionId: rows[i].session_id,
    date: rows[i].started_at,
    config: s.exercises[0]?.config,
    sets: s.exercises[0]?.sets ?? [],
    sessionRpe: rows[i].session_rpe,
  })).filter((h) => h.config && h.sets.some((x) => x.status === 'done' || x.status === 'partial'));
}

/** Loads used last time for each work-set index (for pre-filling). */
export async function lastLoads(db: Db, exerciseId: string): Promise<(number | null)[] | null> {
  return (await lastLoadsContext(db, exerciseId))?.loads ?? null;
}

export interface LastLoads {
  loads: (number | null)[];
  /** Program and week of the session the loads come from (to undo week load modifiers). */
  programId: string | null;
  programWeek: number | null;
}

/** Work-set loads of the most recent completed session with the exercise. */
export async function lastLoadsContext(db: Db, exerciseId: string): Promise<LastLoads | null> {
  const [last] = await exerciseHistory(db, exerciseId, { limit: 1 });
  if (!last) return null;
  const ctx = await db.first<{ program_id: string | null; program_week: number | null }>(
    'SELECT program_id, program_week FROM workout_sessions WHERE id = ?',
    [last.sessionId],
  );
  return {
    loads: last.sets.filter((s) => s.kind === 'work').map((s) => s.actual.load ?? s.planned.load ?? null),
    programId: ctx?.program_id ?? null,
    programWeek: ctx?.program_week ?? null,
  };
}

export async function countSessions(db: Db): Promise<number> {
  const r = await db.first<{ n: number }>("SELECT COUNT(*) AS n FROM workout_sessions WHERE status = 'completed'");
  return r?.n ?? 0;
}
