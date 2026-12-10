/**
 * Versioned SQLite migrations.
 *
 * Rules:
 *  - Never edit a migration that has shipped; add a new one.
 *  - Each migration runs inside its own transaction and is recorded in
 *    `schema_migrations` (the DatabaseMigration entity).
 *  - Planned configuration (programs) and recorded results (sessions) live in
 *    separate tables. Sessions keep a JSON snapshot of the configuration used,
 *    so editing a program never rewrites history.
 */
import type { Db } from './db';

export interface Migration {
  version: number;
  name: string;
  up: (db: Db) => Promise<void>;
}

const sql = (statements: string) => async (db: Db) => {
  for (const stmt of statements.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
    await db.run(stmt);
  }
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: sql(`
CREATE TABLE catalog_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  license TEXT,
  url TEXT,
  exercise_count INTEGER NOT NULL DEFAULT 0,
  imported_at INTEGER NOT NULL
);

CREATE TABLE muscles (
  id TEXT PRIMARY KEY,
  muscle_group TEXT NOT NULL,
  deep INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE equipment (
  id TEXT PRIMARY KEY,
  equipment_group TEXT
);

CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('repdb', 'custom')),
  source_id TEXT,
  source_version TEXT,
  category TEXT,
  force_type TEXT,
  mechanic TEXT,
  difficulty TEXT,
  body_part TEXT,
  variation_group TEXT,
  met REAL,
  is_unilateral INTEGER NOT NULL DEFAULT 0,
  is_bodyweight INTEGER NOT NULL DEFAULT 0,
  tracking TEXT NOT NULL DEFAULT 'reps' CHECK (tracking IN ('reps', 'time')),
  image_start TEXT,
  image_peak TEXT,
  image_main TEXT,
  custom_image_uri TEXT,
  goals TEXT NOT NULL DEFAULT '[]',
  based_on TEXT,
  deprecated INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_exercises_source ON exercises(source, source_id);

CREATE TABLE exercise_translations (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  locale TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'catalog' CHECK (origin IN ('catalog', 'user')),
  name TEXT NOT NULL,
  aliases TEXT NOT NULL DEFAULT '[]',
  description TEXT,
  instructions TEXT NOT NULL DEFAULT '[]',
  tips TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (exercise_id, locale)
);

CREATE TABLE exercise_muscles (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  muscle_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  PRIMARY KEY (exercise_id, muscle_id)
);
CREATE INDEX idx_exercise_muscles_muscle ON exercise_muscles(muscle_id);

CREATE TABLE exercise_equipment (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  equipment_id TEXT NOT NULL,
  PRIMARY KEY (exercise_id, equipment_id)
);

CREATE TABLE exercise_tags (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (exercise_id, tag)
);

CREATE TABLE exercise_favorites (
  exercise_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE exercise_exclusions (
  exercise_id TEXT PRIMARY KEY,
  reason TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE exercise_defaults (
  exercise_id TEXT PRIMARY KEY,
  config TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE equipment_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  preset_key TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE equipment_profile_items (
  profile_id TEXT NOT NULL REFERENCES equipment_profiles(id) ON DELETE CASCADE,
  equipment_id TEXT NOT NULL,
  PRIMARY KEY (profile_id, equipment_id)
);

CREATE TABLE programs (
  id TEXT PRIMARY KEY,
  template_id TEXT,
  template_version INTEGER,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL,
  level TEXT NOT NULL,
  weeks INTEGER NOT NULL CHECK (weeks BETWEEN 1 AND 52),
  week_plan TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (status IN ('draft', 'active', 'paused', 'archived', 'completed')),
  current_week INTEGER NOT NULL DEFAULT 1 CHECK (current_week >= 1),
  current_day_index INTEGER NOT NULL DEFAULT 0 CHECK (current_day_index >= 0),
  started_at INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_programs_status ON programs(status);

CREATE TABLE program_days (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_program_days_program ON program_days(program_id, position);

CREATE TABLE program_exercises (
  id TEXT PRIMARY KEY,
  day_id TEXT NOT NULL REFERENCES program_days(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  tracking TEXT NOT NULL DEFAULT 'reps' CHECK (tracking IN ('reps', 'time')),
  start_reps INTEGER NOT NULL CHECK (start_reps >= 1),
  rep_increment INTEGER NOT NULL,
  set_count INTEGER NOT NULL CHECK (set_count BETWEEN 1 AND 20),
  start_load REAL CHECK (start_load IS NULL OR start_load >= 0),
  load_increment REAL NOT NULL DEFAULT 0,
  rest_seconds INTEGER NOT NULL CHECK (rest_seconds >= 0),
  target_rir INTEGER CHECK (target_rir IS NULL OR target_rir BETWEEN 0 AND 10),
  target_rpe INTEGER CHECK (target_rpe IS NULL OR target_rpe BETWEEN 1 AND 10),
  warmups TEXT NOT NULL DEFAULT '[]',
  overrides TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_program_exercises_day ON program_exercises(day_id, position);

CREATE TABLE workout_sessions (
  id TEXT PRIMARY KEY,
  program_id TEXT,
  program_day_id TEXT,
  program_week INTEGER,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed', 'abandoned')),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  paused_at INTEGER,
  paused_total_ms INTEGER NOT NULL DEFAULT 0,
  current_exercise_index INTEGER NOT NULL DEFAULT 0,
  rest_started_at INTEGER,
  rest_ends_at INTEGER,
  rest_after_set_id TEXT,
  notes TEXT NOT NULL DEFAULT '',
  session_rpe INTEGER CHECK (session_rpe IS NULL OR session_rpe BETWEEN 1 AND 10),
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_started ON workout_sessions(started_at);
CREATE INDEX idx_sessions_status ON workout_sessions(status);
CREATE INDEX idx_sessions_program_day ON workout_sessions(program_day_id);

CREATE TABLE session_exercises (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  program_exercise_id TEXT,
  config_snapshot TEXT NOT NULL,
  substituted_from TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'done', 'skipped')),
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_session_exercises_session ON session_exercises(session_id, position);
CREATE INDEX idx_session_exercises_exercise ON session_exercises(exercise_id);

CREATE TABLE set_results (
  id TEXT PRIMARY KEY,
  session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('warmup', 'work')),
  planned_reps INTEGER NOT NULL CHECK (planned_reps >= 0),
  planned_load REAL CHECK (planned_load IS NULL OR planned_load >= 0),
  planned_rir INTEGER,
  planned_rest INTEGER NOT NULL DEFAULT 0 CHECK (planned_rest >= 0),
  actual_reps INTEGER CHECK (actual_reps IS NULL OR actual_reps >= 0),
  actual_load REAL CHECK (actual_load IS NULL OR actual_load >= 0),
  actual_rir INTEGER,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done', 'partial', 'skipped')),
  modified INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  pain INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER
);
CREATE INDEX idx_set_results_exercise ON set_results(session_exercise_id, position);

CREATE TABLE personal_records (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL,
  type TEXT NOT NULL,
  value REAL NOT NULL,
  reps INTEGER,
  load REAL,
  session_id TEXT NOT NULL,
  set_id TEXT,
  achieved_at INTEGER NOT NULL,
  estimated INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_records_exercise ON personal_records(exercise_id, type, value);
CREATE INDEX idx_records_session ON personal_records(session_id);

CREATE TABLE progression_recommendations (
  id TEXT PRIMARY KEY,
  program_id TEXT,
  program_exercise_id TEXT,
  exercise_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  changes TEXT NOT NULL,
  reason_key TEXT NOT NULL,
  reason_params TEXT NOT NULL,
  confidence TEXT NOT NULL,
  temporary INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'modified', 'expired')),
  applied_changes TEXT,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER,
  consumed_at INTEGER
);
CREATE INDEX idx_recommendations_status ON progression_recommendations(status, created_at);

CREATE TABLE user_preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
)
`),
  },
  {
    version: 2,
    name: 'circuit_ladders',
    // Exercises sharing a key are trained in rounds. Nullable: older data and
    // older backups simply have no circuits.
    up: sql(`
ALTER TABLE program_exercises ADD COLUMN circuit TEXT;
ALTER TABLE session_exercises ADD COLUMN circuit TEXT
`),
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function getSchemaVersion(db: Db): Promise<number> {
  await db.run(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)',
  );
  const row = await db.first<{ v: number | null }>('SELECT MAX(version) AS v FROM schema_migrations');
  return row?.v ?? 0;
}

/** Apply pending migrations in order. Returns the versions applied. */
export async function migrate(db: Db, migrations: Migration[] = MIGRATIONS, now = Date.now()): Promise<number[]> {
  await db.exec('PRAGMA foreign_keys = ON');
  const current = await getSchemaVersion(db);
  const applied: number[] = [];
  for (const m of [...migrations].sort((a, b) => a.version - b.version)) {
    if (m.version <= current) continue;
    await db.transaction(async (tx) => {
      await m.up(tx);
      await tx.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [m.version, m.name, now]);
    });
    applied.push(m.version);
  }
  return applied;
}
