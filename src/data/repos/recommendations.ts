/**
 * Progression recommendations. The engine proposes; the user decides.
 * Accepting writes the change to the user's program (or to the exercise's
 * habitual configuration for free workouts). Official templates are never
 * modified because they are not stored here.
 */
import { newId } from '@/domain/ids';
import { sanitizeSetConfiguration } from '@/domain/ladder';
import { applyRecommendation, recommend, type EngineOptions } from '@/domain/progression';
import type { Recommendation, RecommendationStatus, SetConfiguration, WorkoutSession } from '@/domain/types';
import { bool, json, type Db } from '../db';
import { getExerciseDefault, setExerciseDefault } from './exercises';
import { getProgramExercise, updateProgramExerciseConfig } from './programs';
import { exerciseHistory } from './sessions';

export interface StoredRecommendation extends Recommendation {
  id: string;
  programId: string | null;
  programExerciseId: string | null;
  exerciseId: string;
  sessionId: string;
  status: RecommendationStatus;
  createdAt: number;
}

interface RecRow {
  id: string;
  program_id: string | null;
  program_exercise_id: string | null;
  exercise_id: string;
  session_id: string;
  kind: Recommendation['kind'];
  changes: string;
  reason_key: string;
  reason_params: string;
  confidence: Recommendation['confidence'];
  temporary: number;
  status: RecommendationStatus;
  created_at: number;
}

const toRec = (r: RecRow): StoredRecommendation => ({
  id: r.id,
  programId: r.program_id,
  programExerciseId: r.program_exercise_id,
  exerciseId: r.exercise_id,
  sessionId: r.session_id,
  kind: r.kind,
  changes: json(r.changes, {}),
  reason: { key: r.reason_key, params: json(r.reason_params, {}) },
  confidence: r.confidence,
  temporary: bool(r.temporary),
  status: r.status,
  createdAt: r.created_at,
});

/** Generate recommendations after a completed session. Maintains are stored too (transparency). */
export async function generateRecommendations(
  db: Db,
  session: WorkoutSession,
  opts: EngineOptions,
  now = Date.now(),
): Promise<StoredRecommendation[]> {
  if (session.status !== 'completed') return [];
  const out: StoredRecommendation[] = [];
  const seen = new Set<string>();
  for (const e of session.exercises) {
    const key = e.programExerciseId ?? `free:${e.exerciseId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!e.sets.some((s) => s.kind === 'work' && (s.status === 'done' || s.status === 'partial'))) continue;
    let current: SetConfiguration | null = null;
    if (e.programExerciseId) current = (await getProgramExercise(db, e.programExerciseId))?.config ?? null;
    if (!current) current = (await getExerciseDefault(db, e.exerciseId)) ?? e.config;
    const history = await exerciseHistory(db, e.exerciseId, { programExerciseId: e.programExerciseId, limit: 4 });
    const rec = recommend(current, history, opts);
    const stored: StoredRecommendation = {
      ...rec,
      id: newId(),
      programId: e.programExerciseId ? session.programId : null,
      programExerciseId: e.programExerciseId,
      exerciseId: e.exerciseId,
      sessionId: session.id,
      status: 'pending',
      createdAt: now,
    };
    await db.transaction(async (tx) => {
      // Only the latest recommendation per slot stays pending.
      await tx.run(
        `UPDATE progression_recommendations SET status = 'expired', resolved_at = ?
         WHERE status = 'pending' AND exercise_id = ? AND COALESCE(program_exercise_id, '') = COALESCE(?, '')`,
        [now, e.exerciseId, e.programExerciseId],
      );
      await tx.run(
        `INSERT INTO progression_recommendations (id, program_id, program_exercise_id, exercise_id, session_id, kind, changes,
           reason_key, reason_params, confidence, temporary, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [
          stored.id,
          stored.programId,
          stored.programExerciseId,
          stored.exerciseId,
          stored.sessionId,
          stored.kind,
          JSON.stringify(stored.changes),
          stored.reason.key,
          JSON.stringify(stored.reason.params),
          stored.confidence,
          stored.temporary ? 1 : 0,
          now,
        ],
      );
    });
    out.push(stored);
  }
  return out;
}

export async function listRecommendations(
  db: Db,
  opts: { status?: RecommendationStatus; sessionId?: string; programId?: string; actionableOnly?: boolean } = {},
): Promise<StoredRecommendation[]> {
  const where: string[] = [];
  const params: string[] = [];
  if (opts.status) {
    where.push('status = ?');
    params.push(opts.status);
  }
  if (opts.sessionId) {
    where.push('session_id = ?');
    params.push(opts.sessionId);
  }
  if (opts.programId) {
    where.push('program_id = ?');
    params.push(opts.programId);
  }
  if (opts.actionableOnly) where.push("kind <> 'maintain'");
  const rows = await db.all<RecRow>(
    `SELECT * FROM progression_recommendations ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC`,
    params,
  );
  return rows.map(toRec);
}

/**
 * Resolve a recommendation. `accepted` applies its changes, `modified` applies
 * the user's edited changes, `rejected` changes nothing.
 */
export async function resolveRecommendation(
  db: Db,
  id: string,
  decision: 'accepted' | 'rejected' | 'modified',
  modifiedChanges?: Partial<SetConfiguration>,
  now = Date.now(),
): Promise<void> {
  const row = await db.first<RecRow>('SELECT * FROM progression_recommendations WHERE id = ?', [id]);
  if (!row || row.status !== 'pending') return;
  const rec = toRec(row);
  const changes = decision === 'modified' ? modifiedChanges ?? {} : rec.changes;
  // Temporary adjustments (e.g. a lighter session) are applied when the next
  // session is built and then consumed; they never rewrite the program.
  if (decision !== 'rejected' && !rec.temporary && Object.keys(changes).length > 0) {
    if (rec.programExerciseId) {
      const pe = await getProgramExercise(db, rec.programExerciseId);
      if (pe) await updateProgramExerciseConfig(db, pe.id, sanitizeSetConfiguration(applyRecommendation(pe.config, changes)));
    } else {
      const base =
        (await getExerciseDefault(db, rec.exerciseId)) ??
        (await exerciseHistory(db, rec.exerciseId, { limit: 1 }))[0]?.config ??
        null;
      if (base) await setExerciseDefault(db, rec.exerciseId, applyRecommendation(base, changes), now);
    }
  }
  await db.run('UPDATE progression_recommendations SET status = ?, applied_changes = ?, resolved_at = ? WHERE id = ?', [
    decision,
    decision === 'rejected' ? null : JSON.stringify(changes),
    now,
    id,
  ]);
}

/**
 * The configuration a recommendation would change right now: the program slot,
 * or the exercise's habitual configuration for free workouts.
 */
export async function recommendationBase(
  db: Db,
  rec: Pick<StoredRecommendation, 'programExerciseId' | 'exerciseId'>,
): Promise<SetConfiguration | null> {
  if (rec.programExerciseId) {
    const pe = await getProgramExercise(db, rec.programExerciseId);
    if (pe) return pe.config;
  }
  return (await getExerciseDefault(db, rec.exerciseId)) ?? (await exerciseHistory(db, rec.exerciseId, { limit: 1 }))[0]?.config ?? null;
}

/** Accepted temporary adjustments not yet used by a session. */
export async function pendingTemporaryAdjustments(
  db: Db,
  exerciseId: string,
  programExerciseId: string | null,
): Promise<{ ids: string[]; changes: Partial<SetConfiguration> }> {
  const rows = await db.all<{ id: string; applied_changes: string | null }>(
    `SELECT id, applied_changes FROM progression_recommendations
     WHERE temporary = 1 AND status IN ('accepted','modified') AND consumed_at IS NULL
       AND exercise_id = ? AND COALESCE(program_exercise_id, '') = COALESCE(?, '')
     ORDER BY created_at`,
    [exerciseId, programExerciseId],
  );
  const changes: Partial<SetConfiguration> = {};
  for (const r of rows) Object.assign(changes, json<Partial<SetConfiguration>>(r.applied_changes, {}));
  return { ids: rows.map((r) => r.id), changes };
}

export async function consumeTemporaryAdjustments(db: Db, ids: string[], now = Date.now()): Promise<void> {
  if (ids.length === 0) return;
  await db.run('UPDATE progression_recommendations SET consumed_at = ? WHERE id IN (SELECT value FROM json_each(?))', [
    now,
    JSON.stringify(ids),
  ]);
}
