/**
 * User programs. Official programs live in code as immutable templates
 * (src/content/programs); using, duplicating or editing one always creates a
 * user copy here, so the original template is never altered.
 */
import { normalizeCircuits } from '@/domain/circuit';
import { newId } from '@/domain/ids';
import { sanitizeSetConfiguration } from '@/domain/ladder';
import type {
  Difficulty,
  Program,
  ProgramDay,
  ProgramExercise,
  ProgramGoal,
  ProgramStatus,
  SetConfiguration,
  WeekModifier,
} from '@/domain/types';
import { clamp } from '@/domain/units';
import { json, type Db } from '../db';

interface ProgramRow {
  id: string;
  template_id: string | null;
  template_version: number | null;
  name: string;
  description: string;
  goal: ProgramGoal;
  level: Difficulty;
  weeks: number;
  week_plan: string;
  status: ProgramStatus;
  current_week: number;
  current_day_index: number;
  started_at: number | null;
  notes: string;
  created_at: number;
  updated_at: number;
}

interface PeRow {
  id: string;
  day_id: string;
  exercise_id: string;
  position: number;
  notes: string;
  tracking: 'reps' | 'time';
  start_reps: number;
  rep_increment: number;
  set_count: number;
  start_load: number | null;
  load_increment: number;
  rest_seconds: number;
  target_rir: number | null;
  target_rpe: number | null;
  warmups: string;
  overrides: string;
  circuit: string | null;
}

export function rowToConfig(r: PeRow): SetConfiguration {
  return sanitizeSetConfiguration({
    tracking: r.tracking,
    startReps: r.start_reps,
    repIncrement: r.rep_increment,
    setCount: r.set_count,
    startLoad: r.start_load,
    loadIncrement: r.load_increment,
    restSeconds: r.rest_seconds,
    targetRir: r.target_rir,
    targetRpe: r.target_rpe,
    warmups: json(r.warmups, []),
    overrides: json(r.overrides, {}),
  });
}

function rowToProgram(r: ProgramRow): Program {
  return {
    id: r.id,
    templateId: r.template_id,
    templateVersion: r.template_version,
    name: r.name,
    description: r.description,
    goal: r.goal,
    level: r.level,
    weeks: r.weeks,
    weekPlan: json<WeekModifier[]>(r.week_plan, []),
    status: r.status,
    currentWeek: r.current_week,
    currentDayIndex: r.current_day_index,
    startedAt: r.started_at,
    notes: r.notes,
    days: [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function loadPrograms(db: Db, opts: { ids?: string[]; statuses?: ProgramStatus[] } = {}): Promise<Program[]> {
  const where: string[] = [];
  const params: string[] = [];
  if (opts.ids) {
    where.push('id IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(opts.ids));
  }
  if (opts.statuses) {
    where.push('status IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(opts.statuses));
  }
  const rows = await db.all<ProgramRow>(
    `SELECT * FROM programs ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY updated_at DESC`,
    params,
  );
  if (rows.length === 0) return [];
  const programs = rows.map(rowToProgram);
  const byId = new Map(programs.map((p) => [p.id, p]));
  const ids = JSON.stringify(programs.map((p) => p.id));
  const days = await db.all<{ id: string; program_id: string; position: number; name: string; notes: string }>(
    'SELECT * FROM program_days WHERE program_id IN (SELECT value FROM json_each(?)) ORDER BY position',
    [ids],
  );
  const dayById = new Map<string, ProgramDay>();
  for (const d of days) {
    const day: ProgramDay = { id: d.id, position: d.position, name: d.name, notes: d.notes, exercises: [] };
    dayById.set(d.id, day);
    byId.get(d.program_id)?.days.push(day);
  }
  if (days.length) {
    const pes = await db.all<PeRow>(
      'SELECT * FROM program_exercises WHERE day_id IN (SELECT value FROM json_each(?)) ORDER BY position',
      [JSON.stringify(days.map((d) => d.id))],
    );
    for (const pe of pes) {
      dayById.get(pe.day_id)?.exercises.push({
        id: pe.id,
        exerciseId: pe.exercise_id,
        position: pe.position,
        notes: pe.notes,
        config: rowToConfig(pe),
        circuit: pe.circuit ?? null,
      });
    }
  }
  return programs;
}

export async function getProgram(db: Db, id: string): Promise<Program | null> {
  return (await loadPrograms(db, { ids: [id] }))[0] ?? null;
}

async function writeDays(db: Db, programId: string, days: ProgramDay[]): Promise<void> {
  await db.run('DELETE FROM program_days WHERE program_id = ?', [programId]);
  for (const [di, d] of days.entries()) {
    const dayId = d.id || newId();
    await db.run('INSERT INTO program_days (id, program_id, position, name, notes) VALUES (?, ?, ?, ?, ?)', [
      dayId,
      programId,
      di,
      d.name.trim() || `#${di + 1}`,
      d.notes ?? '',
    ]);
    for (const [ei, pe] of normalizeCircuits(d.exercises).entries()) {
      const c = sanitizeSetConfiguration(pe.config);
      await db.run(
        `INSERT INTO program_exercises (id, day_id, exercise_id, position, notes, tracking, start_reps, rep_increment,
           set_count, start_load, load_increment, rest_seconds, target_rir, target_rpe, warmups, overrides, circuit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          pe.id || newId(),
          dayId,
          pe.exerciseId,
          ei,
          pe.notes ?? '',
          c.tracking,
          c.startReps,
          c.repIncrement,
          c.setCount,
          c.startLoad,
          c.loadIncrement,
          c.restSeconds,
          c.targetRir,
          c.targetRpe,
          JSON.stringify(c.warmups),
          JSON.stringify(c.overrides),
          pe.circuit ?? null,
        ],
      );
    }
  }
}

export function sanitizeWeekPlan(plan: unknown, weeks: number): WeekModifier[] {
  const arr = Array.isArray(plan) ? plan : [];
  const out: WeekModifier[] = [];
  for (let i = 0; i < weeks; i++) {
    const m = (arr[i] ?? {}) as Partial<WeekModifier>;
    const kind = (['base', 'build', 'peak', 'deload'] as const).includes(m.kind as never) ? (m.kind as WeekModifier['kind']) : 'base';
    const n = (v: unknown, d: number, lo: number, hi: number) =>
      typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d;
    out.push({
      kind,
      repsDelta: n(m.repsDelta, 0, -10, 10),
      setsDelta: n(m.setsDelta, 0, -5, 5),
      loadPercent: n(m.loadPercent, 100, 30, 150),
      rirDelta: n(m.rirDelta, 0, -5, 5),
    });
  }
  return out;
}

export interface ProgramInput {
  id?: string;
  templateId?: string | null;
  templateVersion?: number | null;
  name: string;
  description?: string;
  goal: ProgramGoal;
  level: Difficulty;
  weeks: number;
  weekPlan?: WeekModifier[];
  status?: ProgramStatus;
  notes?: string;
  days: ProgramDay[];
}

/** Create or fully replace a program (days and exercises included). */
export async function saveProgram(db: Db, input: ProgramInput, now = Date.now()): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('program_name_required');
  const weeks = clamp(Math.round(input.weeks || 1), 1, 52);
  const weekPlan = sanitizeWeekPlan(input.weekPlan, weeks);
  const id = input.id ?? newId();
  await db.transaction(async (tx) => {
    const existing = await tx.first<ProgramRow>('SELECT * FROM programs WHERE id = ?', [id]);
    if (existing) {
      const dayCount = input.days.length;
      await tx.run(
        `UPDATE programs SET name = ?, description = ?, goal = ?, level = ?, weeks = ?, week_plan = ?, notes = ?,
           current_week = MIN(current_week, ?), current_day_index = CASE WHEN current_day_index >= ? THEN 0 ELSE current_day_index END,
           status = COALESCE(?, status), updated_at = ? WHERE id = ?`,
        [
          name,
          input.description ?? '',
          input.goal,
          input.level,
          weeks,
          JSON.stringify(weekPlan),
          input.notes ?? existing.notes,
          weeks,
          Math.max(1, dayCount),
          input.status ?? null,
          now,
          id,
        ],
      );
    } else {
      await tx.run(
        `INSERT INTO programs (id, template_id, template_version, name, description, goal, level, weeks, week_plan, status,
           current_week, current_day_index, started_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?, ?, ?)`,
        [
          id,
          input.templateId ?? null,
          input.templateVersion ?? null,
          name,
          input.description ?? '',
          input.goal,
          input.level,
          weeks,
          JSON.stringify(weekPlan),
          input.status ?? 'draft',
          input.notes ?? '',
          now,
          now,
        ],
      );
    }
    await writeDays(tx, id, input.days);
  });
  return id;
}

/** Deep copy with fresh ids (used for "duplicate" and for template instances). */
export function cloneDays(days: ProgramDay[]): ProgramDay[] {
  return days.map((d, di) => ({
    id: newId(),
    position: di,
    name: d.name,
    notes: d.notes,
    exercises: d.exercises.map((pe, ei): ProgramExercise => ({
      id: newId(),
      exerciseId: pe.exerciseId,
      position: ei,
      notes: pe.notes,
      config: sanitizeSetConfiguration(JSON.parse(JSON.stringify(pe.config))),
      circuit: pe.circuit ?? null,
    })),
  }));
}

export async function duplicateProgram(db: Db, id: string, newName: string, now = Date.now()): Promise<string> {
  const p = await getProgram(db, id);
  if (!p) throw new Error('program_not_found');
  return saveProgram(
    db,
    {
      templateId: p.templateId,
      templateVersion: p.templateVersion,
      name: newName,
      description: p.description,
      goal: p.goal,
      level: p.level,
      weeks: p.weeks,
      weekPlan: p.weekPlan,
      status: 'draft',
      notes: p.notes,
      days: cloneDays(p.days),
    },
    now,
  );
}

/**
 * Status changes. Activating a program pauses any other active one, because
 * "Hoy" follows a single active program. Nothing is ever deleted here.
 */
export async function setProgramStatus(db: Db, id: string, status: ProgramStatus, now = Date.now()): Promise<void> {
  await db.transaction(async (tx) => {
    if (status === 'active') {
      await tx.run("UPDATE programs SET status = 'paused', updated_at = ? WHERE status = 'active' AND id <> ?", [now, id]);
      await tx.run('UPDATE programs SET status = ?, started_at = COALESCE(started_at, ?), updated_at = ? WHERE id = ?', [
        status,
        now,
        now,
        id,
      ]);
    } else {
      await tx.run('UPDATE programs SET status = ?, updated_at = ? WHERE id = ?', [status, now, id]);
    }
  });
}

export async function restartProgram(db: Db, id: string, now = Date.now()): Promise<void> {
  await db.run(
    "UPDATE programs SET current_week = 1, current_day_index = 0, started_at = ?, status = CASE WHEN status IN ('completed','archived') THEN 'paused' ELSE status END, updated_at = ? WHERE id = ?",
    [now, now, id],
  );
}

export async function deleteProgram(db: Db, id: string): Promise<void> {
  // History keeps its own snapshots, so removing a program never alters it.
  await db.run('DELETE FROM programs WHERE id = ?', [id]);
}

/** Move the program pointer to the next day after a completed session. */
export async function advanceProgram(db: Db, id: string, completedDayId: string, now = Date.now()): Promise<Program | null> {
  return db.transaction(async (tx) => {
    const [p] = await loadPrograms(tx, { ids: [id] });
    if (!p || p.days.length === 0) return p ?? null;
    const idx = p.days.findIndex((d) => d.id === completedDayId);
    const from = idx >= 0 ? idx : p.currentDayIndex;
    let nextDay = from + 1;
    let week = p.currentWeek;
    if (nextDay >= p.days.length) {
      nextDay = 0;
      week += 1;
    }
    const completed = week > p.weeks;
    await tx.run('UPDATE programs SET current_day_index = ?, current_week = ?, status = ?, updated_at = ? WHERE id = ?', [
      completed ? 0 : nextDay,
      completed ? p.weeks : week,
      completed ? 'completed' : p.status,
      now,
      id,
    ]);
    return { ...p, currentDayIndex: completed ? 0 : nextDay, currentWeek: completed ? p.weeks : week, status: completed ? 'completed' : p.status };
  });
}

export async function setProgramPosition(db: Db, id: string, week: number, dayIndex: number, now = Date.now()): Promise<void> {
  await db.run('UPDATE programs SET current_week = ?, current_day_index = ?, updated_at = ? WHERE id = ?', [
    Math.max(1, Math.round(week)),
    Math.max(0, Math.round(dayIndex)),
    now,
    id,
  ]);
}

/** Update a single program exercise configuration (e.g. accepted recommendation). */
export async function updateProgramExerciseConfig(db: Db, programExerciseId: string, config: SetConfiguration): Promise<boolean> {
  const c = sanitizeSetConfiguration(config);
  const r = await db.run(
    `UPDATE program_exercises SET tracking = ?, start_reps = ?, rep_increment = ?, set_count = ?, start_load = ?,
       load_increment = ?, rest_seconds = ?, target_rir = ?, target_rpe = ?, warmups = ?, overrides = ? WHERE id = ?`,
    [
      c.tracking,
      c.startReps,
      c.repIncrement,
      c.setCount,
      c.startLoad,
      c.loadIncrement,
      c.restSeconds,
      c.targetRir,
      c.targetRpe,
      JSON.stringify(c.warmups),
      JSON.stringify(c.overrides),
      programExerciseId,
    ],
  );
  return r.changes > 0;
}

/**
 * Point program exercises at other exercises (e.g. accepted equipment swaps),
 * keeping their ladder configuration, notes and position.
 */
export async function replaceProgramExercises(db: Db, programId: string, swaps: { programExerciseId: string; exerciseId: string }[], now = Date.now()): Promise<number> {
  let changed = 0;
  await db.transaction(async (tx) => {
    for (const s of swaps) {
      const r = await tx.run(
        'UPDATE program_exercises SET exercise_id = ? WHERE id = ? AND day_id IN (SELECT id FROM program_days WHERE program_id = ?)',
        [s.exerciseId, s.programExerciseId, programId],
      );
      changed += r.changes;
    }
    if (changed) await tx.run('UPDATE programs SET updated_at = ? WHERE id = ?', [now, programId]);
  });
  return changed;
}

export async function getProgramExercise(db: Db, programExerciseId: string): Promise<(ProgramExercise & { dayId: string; programId: string }) | null> {
  const r = await db.first<PeRow & { program_id: string }>(
    'SELECT pe.*, d.program_id FROM program_exercises pe JOIN program_days d ON d.id = pe.day_id WHERE pe.id = ?',
    [programExerciseId],
  );
  if (!r) return null;
  return { id: r.id, exerciseId: r.exercise_id, position: r.position, notes: r.notes, config: rowToConfig(r), dayId: r.day_id, programId: r.program_id };
}

// ---------------------------------------------------------------------------
// Program file export / import (open JSON format)
// ---------------------------------------------------------------------------

export const PROGRAM_FILE_FORMAT = 'increp.program';
export const PROGRAM_FILE_VERSION = 1;

export interface ProgramFile {
  format: typeof PROGRAM_FILE_FORMAT;
  version: number;
  exportedAt: string;
  program: {
    name: string;
    description: string;
    goal: ProgramGoal;
    level: Difficulty;
    weeks: number;
    weekPlan: WeekModifier[];
    notes: string;
    templateId: string | null;
    days: { name: string; notes: string; exercises: { exerciseId: string; notes: string; config: SetConfiguration; circuit?: string | null }[] }[];
  };
}

export function programToFile(p: Program, now = Date.now()): ProgramFile {
  return {
    format: PROGRAM_FILE_FORMAT,
    version: PROGRAM_FILE_VERSION,
    exportedAt: new Date(now).toISOString(),
    program: {
      name: p.name,
      description: p.description,
      goal: p.goal,
      level: p.level,
      weeks: p.weeks,
      weekPlan: p.weekPlan,
      notes: p.notes,
      templateId: p.templateId,
      days: p.days.map((d) => ({
        name: d.name,
        notes: d.notes,
        exercises: d.exercises.map((e) => ({ exerciseId: e.exerciseId, notes: e.notes, config: e.config, circuit: e.circuit ?? null })),
      })),
    },
  };
}

const GOALS: ProgramGoal[] = ['general', 'fat_loss', 'hypertrophy', 'strength', 'endurance', 'calisthenics', 'mobility'];
const LEVELS: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

export interface ProgramImportResult {
  id: string;
  missingExercises: string[];
}

/** Validate and import a program file. Unknown exercises are reported and skipped. */
export async function importProgramFile(db: Db, raw: unknown, now = Date.now()): Promise<ProgramImportResult> {
  const f = raw as Partial<ProgramFile>;
  if (!f || f.format !== PROGRAM_FILE_FORMAT || typeof f.version !== 'number' || !f.program) throw new Error('invalid_program_file');
  if (f.version > PROGRAM_FILE_VERSION) throw new Error('program_file_too_new');
  const p = f.program;
  if (typeof p.name !== 'string' || !Array.isArray(p.days)) throw new Error('invalid_program_file');
  const known = new Set((await db.all<{ id: string }>('SELECT id FROM exercises')).map((r) => r.id));
  const missing = new Set<string>();
  const days: ProgramDay[] = p.days.slice(0, 14).map((d, di) => ({
    id: newId(),
    position: di,
    name: typeof d?.name === 'string' ? d.name.slice(0, 80) : `#${di + 1}`,
    notes: typeof d?.notes === 'string' ? d.notes.slice(0, 2000) : '',
    exercises: (Array.isArray(d?.exercises) ? d.exercises : [])
      .filter((e) => {
        const ok = typeof e?.exerciseId === 'string' && known.has(e.exerciseId);
        if (!ok && typeof e?.exerciseId === 'string') missing.add(e.exerciseId);
        return ok;
      })
      .slice(0, 40)
      .map((e, ei) => ({
        id: newId(),
        exerciseId: e.exerciseId,
        position: ei,
        notes: typeof e.notes === 'string' ? e.notes.slice(0, 2000) : '',
        config: sanitizeSetConfiguration(e.config),
        circuit: typeof e.circuit === 'string' ? e.circuit.slice(0, 16) : null,
      })),
  }));
  const id = await saveProgram(
    db,
    {
      name: p.name.slice(0, 80) || 'Program',
      description: typeof p.description === 'string' ? p.description.slice(0, 4000) : '',
      goal: GOALS.includes(p.goal as ProgramGoal) ? (p.goal as ProgramGoal) : 'general',
      level: LEVELS.includes(p.level as Difficulty) ? (p.level as Difficulty) : 'intermediate',
      weeks: typeof p.weeks === 'number' ? p.weeks : 4,
      weekPlan: p.weekPlan,
      notes: typeof p.notes === 'string' ? p.notes : '',
      templateId: typeof p.templateId === 'string' ? p.templateId : null,
      status: 'draft',
      days,
    },
    now,
  );
  return { id, missingExercises: [...missing] };
}
