/**
 * Backups, restore, open-format export and personal data deletion.
 *
 * A backup contains only USER data (programs, sessions, records,
 * recommendations, preferences, profiles, custom exercises, favorites,
 * exclusions, user translations, habitual configurations). The exercise
 * catalog is third-party data and is never exported.
 */
import { sessionTotals } from '@/domain/stats';
import type { WorkoutSession } from '@/domain/types';
import type { Db, SqlValue } from './db';
import { LATEST_SCHEMA_VERSION } from './migrations';
import { listSessions } from './repos/sessions';

export const BACKUP_FORMAT = 'increp.backup';
export const BACKUP_VERSION = 1;

/** Tables exported verbatim, in dependency order for restore. */
const USER_TABLES: { table: string; where?: string }[] = [
  { table: 'exercises', where: "source = 'custom'" },
  { table: 'exercise_translations', where: "origin = 'user'" },
  { table: 'exercise_muscles', where: "exercise_id LIKE 'custom:%'" },
  { table: 'exercise_equipment', where: "exercise_id LIKE 'custom:%'" },
  { table: 'exercise_tags', where: "exercise_id LIKE 'custom:%'" },
  { table: 'exercise_favorites' },
  { table: 'exercise_exclusions' },
  { table: 'exercise_defaults' },
  { table: 'equipment_profiles' },
  { table: 'equipment_profile_items' },
  { table: 'programs' },
  { table: 'program_days' },
  { table: 'program_exercises' },
  { table: 'workout_sessions' },
  { table: 'session_exercises' },
  { table: 'set_results' },
  { table: 'personal_records' },
  { table: 'progression_recommendations' },
  { table: 'user_preferences' },
];

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  schemaVersion: number;
  createdAt: string;
  app: { name: 'INCREP'; version: string };
  tables: Record<string, Record<string, SqlValue>[]>;
}

export async function createBackup(db: Db, appVersion: string, now = Date.now()): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const t of USER_TABLES) {
    tables[t.table] = await db.all<Record<string, SqlValue>>(`SELECT * FROM ${t.table} ${t.where ? `WHERE ${t.where}` : ''}`);
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: LATEST_SCHEMA_VERSION,
    createdAt: new Date(now).toISOString(),
    app: { name: 'INCREP', version: appVersion },
    tables,
  };
}

const IDENT = /^[a-z_]+$/;

/** Delete every piece of user data (keeps the catalog). */
export async function deleteAllUserData(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    // Child tables first (foreign keys).
    for (const t of [...USER_TABLES].reverse()) {
      if (t.table === 'exercise_translations') await tx.run("DELETE FROM exercise_translations WHERE origin = 'user' OR exercise_id LIKE 'custom:%'");
      else await tx.run(`DELETE FROM ${t.table} ${t.where ? `WHERE ${t.where}` : ''}`);
    }
  });
}

export interface RestoreResult {
  rows: number;
  tables: number;
}

/**
 * Restore a backup, replacing all current user data. Runs in one transaction:
 * if anything is invalid, nothing changes.
 */
export async function restoreBackup(db: Db, raw: unknown): Promise<RestoreResult> {
  const b = raw as Partial<BackupFile>;
  if (!b || b.format !== BACKUP_FORMAT || typeof b.version !== 'number' || typeof b.tables !== 'object' || !b.tables) {
    throw new Error('invalid_backup');
  }
  if (b.version > BACKUP_VERSION || (b.schemaVersion ?? 0) > LATEST_SCHEMA_VERSION) throw new Error('backup_too_new');
  const allowed = new Set(USER_TABLES.map((t) => t.table));
  let rows = 0;
  let tables = 0;
  await db.transaction(async (tx) => {
    for (const t of [...USER_TABLES].reverse()) {
      if (t.table === 'exercise_translations') await tx.run("DELETE FROM exercise_translations WHERE origin = 'user' OR exercise_id LIKE 'custom:%'");
      else await tx.run(`DELETE FROM ${t.table} ${t.where ? `WHERE ${t.where}` : ''}`);
    }
    for (const t of USER_TABLES) {
      const data = (b.tables as Record<string, unknown>)[t.table];
      if (!allowed.has(t.table) || data == null) continue;
      if (!Array.isArray(data)) throw new Error(`invalid_backup_table:${t.table}`);
      const columns = new Set(
        (await tx.all<{ name: string }>(`SELECT name FROM pragma_table_info('${t.table}')`)).map((c) => c.name),
      );
      tables++;
      for (const row of data) {
        if (!row || typeof row !== 'object') throw new Error(`invalid_backup_row:${t.table}`);
        const entries = Object.entries(row as Record<string, unknown>).filter(([k]) => IDENT.test(k) && columns.has(k));
        if (entries.length === 0) continue;
        for (const [, v] of entries) {
          if (v !== null && typeof v !== 'string' && typeof v !== 'number') throw new Error(`invalid_backup_value:${t.table}`);
        }
        // Translations of catalog exercises may already exist: user ones win.
        const verb = t.table === 'exercise_translations' ? 'INSERT OR REPLACE' : 'INSERT';
        await tx.run(
          `${verb} INTO ${t.table} (${entries.map(([k]) => k).join(', ')}) VALUES (${entries.map(() => '?').join(', ')})`,
          entries.map(([, v]) => v as SqlValue),
        );
        rows++;
      }
    }
    const fk = await tx.all('PRAGMA foreign_key_check');
    if (fk.length > 0) throw new Error('backup_integrity_error');
  });
  return { rows, tables };
}

// ---------------------------------------------------------------------------
// Open formats: CSV and JSON exports of training history
// ---------------------------------------------------------------------------

export function csvCell(v: unknown): string {
  if (v == null) return '';
  let s = String(v);
  // Text starting like a formula would run in spreadsheet apps: neutralise it.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const SETS_CSV_HEADER = [
  'session_id',
  'session_date',
  'session_name',
  'program_id',
  'program_week',
  'exercise_position',
  'exercise_id',
  'exercise_name',
  'set_position',
  'set_kind',
  'status',
  'planned_reps',
  'planned_load_kg',
  'planned_rir',
  'actual_reps',
  'actual_load_kg',
  'actual_rir',
  'modified',
  'added',
  'pain',
  'completed_at',
];

export function sessionsToCsv(sessions: WorkoutSession[]): string {
  const lines = [SETS_CSV_HEADER.join(',')];
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    s.exercises.forEach((e, ei) =>
      e.sets.forEach((st, si) => {
        lines.push(
          [
            s.id,
            new Date(s.startedAt).toISOString(),
            s.name,
            s.programId,
            s.programWeek,
            ei + 1,
            e.exerciseId,
            e.exerciseName,
            si + 1,
            st.kind,
            st.status,
            st.planned.reps,
            st.planned.load,
            st.planned.rir,
            st.actual.reps,
            st.actual.load,
            st.actual.rir,
            st.modified ? 1 : 0,
            st.added ? 1 : 0,
            st.pain ? 1 : 0,
            st.completedAt ? new Date(st.completedAt).toISOString() : '',
          ]
            .map(csvCell)
            .join(','),
        );
      }),
    );
  }
  return lines.join('\n') + '\n';
}

export function sessionsToJson(sessions: WorkoutSession[]) {
  return {
    format: 'increp.sessions',
    version: 1,
    units: { load: 'kg', duration: 'ms' },
    sessions: sessions.map((s) => ({ ...s, totals: sessionTotals(s) })),
  };
}

export async function exportHistory(db: Db) {
  const sessions = await listSessions(db, { statuses: ['completed', 'abandoned'] });
  return { csv: sessionsToCsv(sessions), json: sessionsToJson(sessions), count: sessions.length };
}
