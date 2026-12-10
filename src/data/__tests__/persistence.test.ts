import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSetConfiguration } from '@/domain/ladder';
import { DEFAULT_ENGINE_OPTIONS } from '@/domain/progression';
import type { ProgramDay, WorkoutSession } from '@/domain/types';
import { createSession, reduceWorkout, type WorkoutContext } from '@/domain/workout';
import { createBackup, deleteAllUserData, exportHistory, restoreBackup } from '../backup';
import { getCatalogVersion, importCatalog, type CatalogExercise, type CatalogFile } from '../catalog';
import type { Db } from '../db';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, getSchemaVersion, migrate, type Migration } from '../migrations';
import {
  deleteCustomExercise,
  getExercise,
  loadExercises,
  repdbId,
  saveCustomExercise,
  saveUserTranslation,
  setFavorite,
  listFavorites,
} from '../repos/exercises';
import { listProfiles, saveProfile, seedDefaultProfiles, setActiveProfile } from '../repos/equipment';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from '../repos/preferences';
import {
  advanceProgram,
  duplicateProgram,
  getProgram,
  importProgramFile,
  programToFile,
  saveProgram,
  setProgramStatus,
  loadPrograms,
} from '../repos/programs';
import { bestRecords, rebuildRecords, recordImprovementsBySession, recordSession } from '../repos/records';
import {
  consumeTemporaryAdjustments,
  generateRecommendations,
  listRecommendations,
  pendingTemporaryAdjustments,
  resolveRecommendation,
} from '../repos/recommendations';
import { deleteSession, exerciseHistory, getOpenSession, lastLoads, listSessions, loadSession, previousEquivalentSession, saveSession } from '../repos/sessions';
import { openMemoryDb } from './nodeDb';

function ex(sourceId: string, over: Partial<CatalogExercise> = {}): CatalogExercise {
  return {
    sourceId,
    names: { en: `EN ${sourceId}`, es: `ES ${sourceId}`, de: `DE ${sourceId}` },
    descriptions: { en: 'desc', es: 'desc es', de: null },
    instructions: { en: ['a', 'b'], es: ['x', 'y'], de: [] },
    tips: { en: [], es: [], de: [] },
    category: 'strength',
    forceType: 'push',
    mechanic: 'compound',
    difficulty: 'beginner',
    bodyPart: 'chest',
    equipment: ['barbell'],
    primaryMuscles: ['pectoralis_major'],
    secondaryMuscles: ['triceps_brachii'],
    goals: ['strength'],
    tags: ['push_day'],
    variationGroup: 'bench-press',
    met: 5,
    isUnilateral: false,
    isBodyweight: false,
    tracking: 'reps',
    images: { start: `${sourceId}-start`, peak: `${sourceId}-peak` },
    ...over,
  };
}

const catalog = (version: string, exercises: CatalogExercise[]): CatalogFile => ({
  source: 'repdb',
  name: 'RepDB',
  version,
  license: 'RepDB Free Tier',
  url: 'https://repdb.co',
  locales: ['en', 'es', 'de'],
  exercises,
});

let db: Db;
let n = 0;
const ids = () => `id${++n}`;
const ctx = (now: number): WorkoutContext => ({ now, newId: ids, loadStep: 2.5 });

beforeEach(async () => {
  db = openMemoryDb();
  await migrate(db);
  await importCatalog(db, catalog('v1', [ex('bench'), ex('row', { forceType: 'pull', primaryMuscles: ['latissimus_dorsi'], bodyPart: 'back' })]));
});

async function completedSession(
  exerciseId: string,
  load: number | null,
  now: number,
  opts: { programExerciseId?: string; programId?: string; dayId?: string; reps?: number[] } = {},
): Promise<WorkoutSession> {
  let s = createSession(
    {
      name: 'S',
      programId: opts.programId ?? null,
      programDayId: opts.dayId ?? null,
      items: [
        {
          exerciseId,
          exerciseName: exerciseId,
          programExerciseId: opts.programExerciseId ?? null,
          config: defaultSetConfiguration({ startReps: 3, repIncrement: 1, setCount: 3, startLoad: load, restSeconds: 60 }),
        },
      ],
    },
    ctx(now),
  );
  s.exercises[0].sets.forEach((st, i) => {
    s = reduceWorkout(s, { type: 'completeSet', setId: st.id, reps: opts.reps?.[i] }, ctx(now + (i + 1) * 60_000));
  });
  s = reduceWorkout(s, { type: 'finish' }, ctx(now + 600_000));
  await saveSession(db, s);
  return s;
}

describe('migrations', () => {
  it('creates the schema and records the version', async () => {
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await migrate(db)).toEqual([]); // idempotent
  });
  it('applies new migrations in order inside transactions', async () => {
    const extra: Migration = { version: LATEST_SCHEMA_VERSION + 1, name: 'add_test', up: async (d) => void (await d.run('CREATE TABLE t_test (x INTEGER)')) };
    expect(await migrate(db, [...MIGRATIONS, extra])).toEqual([LATEST_SCHEMA_VERSION + 1]);
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION + 1);
  });
  it('a failing migration rolls back and is not recorded', async () => {
    const bad: Migration = {
      version: LATEST_SCHEMA_VERSION + 1,
      name: 'broken',
      up: async (d) => {
        await d.run('CREATE TABLE t_half (x INTEGER)');
        await d.run('THIS IS NOT SQL');
      },
    };
    await expect(migrate(db, [...MIGRATIONS, bad])).rejects.toThrow();
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await db.first("SELECT name FROM sqlite_master WHERE name = 't_half'")).toBeNull();
  });
});

describe('catalog import', () => {
  it('imports exercises with provenance, translations and relations', async () => {
    const e = await getExercise(db, repdbId('bench'));
    expect(e?.source).toBe('repdb');
    expect(e?.sourceId).toBe('bench');
    expect(e?.sourceVersion).toBe('v1');
    expect(e?.texts.es?.name).toBe('ES bench');
    expect(e?.texts.es?.aliases).toContain('EN bench');
    expect(e?.primaryMuscles).toEqual(['pectoralis_major']);
    expect(e?.equipment).toEqual(['barbell']);
    expect(await getCatalogVersion(db)).toBe('v1');
  });
  it('skips the same version and updates without touching user data', async () => {
    expect((await importCatalog(db, catalog('v1', [ex('bench')]))).skipped).toBe(true);
    const custom = await saveCustomExercise(db, { name: 'Mi press', locale: 'es', primaryMuscles: ['pectoralis_major'], equipment: [] });
    await saveUserTranslation(db, repdbId('bench'), 'es', { name: 'Mi nombre', aliases: [], description: null, instructions: [], tips: [] });
    const r = await importCatalog(db, catalog('v2', [ex('bench', { names: { en: 'Bench v2', es: 'Banca v2', de: 'x' } }), ex('squat')]));
    expect(r).toMatchObject({ skipped: false, inserted: 1, updated: 1, deprecated: 1 });
    const bench = await getExercise(db, repdbId('bench'));
    expect(bench?.texts.es?.name).toBe('Mi nombre'); // user translation preserved
    expect(bench?.texts.en?.name).toBe('Bench v2');
    expect((await getExercise(db, repdbId('row')))?.deprecated).toBe(true); // never deleted
    expect((await getExercise(db, custom))?.texts.es?.name).toBe('Mi press');
  });
});

describe('custom exercises', () => {
  it('creates, edits and deletes or hides depending on usage', async () => {
    const id = await saveCustomExercise(db, { name: 'Remo casero', locale: 'es', primaryMuscles: ['latissimus_dorsi'], equipment: ['resistance_band'] });
    await saveCustomExercise(db, { id, name: 'Remo con banda', locale: 'es', primaryMuscles: ['latissimus_dorsi'], equipment: ['resistance_band'], instructions: ['Tira'] });
    const e = await getExercise(db, id);
    expect(e?.texts.es?.name).toBe('Remo con banda');
    expect(e?.texts.es?.instructions).toEqual(['Tira']);
    expect(await deleteCustomExercise(db, id)).toBe('deleted');
    const used = await saveCustomExercise(db, { name: 'Usado', locale: 'es', primaryMuscles: [], equipment: [] });
    await completedSession(used, null, 1000);
    expect(await deleteCustomExercise(db, used)).toBe('hidden');
    await expect(saveCustomExercise(db, { id: repdbId('bench'), name: 'x', locale: 'es', primaryMuscles: [], equipment: [] })).rejects.toThrow();
  });
  it('favorites', async () => {
    await setFavorite(db, repdbId('bench'), true, 1);
    await setFavorite(db, repdbId('bench'), true, 2);
    expect(await listFavorites(db)).toEqual([repdbId('bench')]);
    await setFavorite(db, repdbId('bench'), false);
    expect(await listFavorites(db)).toEqual([]);
  });
  it('loads all exercises in bulk', async () => {
    expect((await loadExercises(db)).length).toBe(2);
  });
});

function days(): ProgramDay[] {
  return [
    {
      id: 'd1',
      position: 0,
      name: 'A',
      notes: '',
      exercises: [{ id: 'pe1', exerciseId: repdbId('bench'), position: 0, notes: '', config: defaultSetConfiguration({ startReps: 3, setCount: 5, startLoad: 60 }) }],
    },
    {
      id: 'd2',
      position: 1,
      name: 'B',
      notes: '',
      exercises: [{ id: 'pe2', exerciseId: repdbId('row'), position: 0, notes: '', config: defaultSetConfiguration({ startReps: 6, repIncrement: 2, setCount: 4 }) }],
    },
  ];
}

describe('programs', () => {
  it('saves, loads, duplicates without sharing ids, and keeps the original untouched', async () => {
    const id = await saveProgram(db, { name: 'P', goal: 'strength', level: 'intermediate', weeks: 4, days: days() });
    const p = await getProgram(db, id);
    expect(p?.days.map((d) => d.exercises[0].config.startReps)).toEqual([3, 6]);
    expect(p?.weekPlan).toHaveLength(4);
    const copy = await duplicateProgram(db, id, 'P copia');
    const c = await getProgram(db, copy);
    expect(c?.days[0].id).not.toBe(p?.days[0].id);
    await saveProgram(db, { ...c!, days: c!.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, config: { ...e.config, startReps: 10 } })) })) });
    expect((await getProgram(db, id))?.days[0].exercises[0].config.startReps).toBe(3);
  });
  it('only one active program; advancing wraps weeks and completes', async () => {
    const a = await saveProgram(db, { name: 'A', goal: 'general', level: 'beginner', weeks: 1, days: days() });
    const b = await saveProgram(db, { name: 'B', goal: 'general', level: 'beginner', weeks: 1, days: [] });
    await setProgramStatus(db, a, 'active');
    await setProgramStatus(db, b, 'active');
    expect((await getProgram(db, a))?.status).toBe('paused');
    const p = (await getProgram(db, a))!;
    let r = await advanceProgram(db, a, p.days[0].id);
    expect(r?.currentDayIndex).toBe(1);
    r = await advanceProgram(db, a, p.days[1].id);
    expect(r?.status).toBe('completed');
  });
  it('exports and imports programs, reporting unknown exercises', async () => {
    const id = await saveProgram(db, { name: 'Export', goal: 'hypertrophy', level: 'advanced', weeks: 6, days: days() });
    const file = programToFile((await getProgram(db, id))!);
    file.program.days[0].exercises.push({ exerciseId: 'repdb:unknown', notes: '', config: defaultSetConfiguration() });
    const r = await importProgramFile(db, JSON.parse(JSON.stringify(file)));
    expect(r.missingExercises).toEqual(['repdb:unknown']);
    const imported = await getProgram(db, r.id);
    expect(imported?.days[0].exercises).toHaveLength(1);
    expect(imported?.status).toBe('draft');
    await expect(importProgramFile(db, { format: 'nope' })).rejects.toThrow('invalid_program_file');
  });
  it('keeps circuits through save, load, duplicate, export/import and sessions', async () => {
    const cfg = defaultSetConfiguration({ startReps: 3, setCount: 3, restSeconds: 15 });
    const day: ProgramDay = {
      id: 'dc',
      position: 0,
      name: 'C',
      notes: '',
      exercises: [
        { id: 'x1', exerciseId: repdbId('row'), position: 0, notes: '', config: cfg, circuit: 'k' },
        { id: 'x2', exerciseId: repdbId('bench'), position: 1, notes: '', config: { ...cfg, restSeconds: 120 }, circuit: 'k' },
      ],
    };
    const id = await saveProgram(db, { name: 'Circ', goal: 'general', level: 'beginner', weeks: 1, days: [day] });
    const p = (await getProgram(db, id))!;
    expect(p.days[0].exercises.map((e) => e.circuit)).toEqual(['c1', 'c1']);
    const copy = (await getProgram(db, await duplicateProgram(db, id, 'copy')))!;
    expect(copy.days[0].exercises.map((e) => e.circuit)).toEqual(['c1', 'c1']);
    const imported = (await getProgram(db, (await importProgramFile(db, JSON.parse(JSON.stringify(programToFile(p))))).id))!;
    expect(imported.days[0].exercises.map((e) => e.circuit)).toEqual(['c1', 'c1']);
    const s = createSession(
      { name: 'S', items: p.days[0].exercises.map((e) => ({ exerciseId: e.exerciseId, exerciseName: 'x', programExerciseId: e.id, config: e.config, circuit: e.circuit })) },
      ctx(1000),
    );
    await saveSession(db, s);
    expect((await loadSession(db, s.id))?.exercises.map((e) => e.circuit)).toEqual(['c1', 'c1']);
  });
  it('rejects invalid configurations at the database level', async () => {
    const id = await saveProgram(db, { name: 'X', goal: 'general', level: 'beginner', weeks: 1, days: days() });
    await expect(db.run('UPDATE program_exercises SET start_reps = 0 WHERE day_id IN (SELECT id FROM program_days WHERE program_id = ?)', [id])).rejects.toThrow();
  });
});

describe('sessions: autosave, recovery and history', () => {
  it('persists every intermediate state and resumes exactly', async () => {
    let s = createSession({ name: 'Free', items: [{ exerciseId: repdbId('bench'), exerciseName: 'Bench', programExerciseId: null, config: defaultSetConfiguration({ startReps: 3, setCount: 3, startLoad: 50, restSeconds: 90 }) }] }, ctx(1000));
    await saveSession(db, s);
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id, reps: 2, load: 47.5 }, ctx(2000));
    await saveSession(db, s);
    s = reduceWorkout(s, { type: 'addSet', exerciseId: s.exercises[0].id }, ctx(3000));
    s = reduceWorkout(s, { type: 'pause' }, ctx(4000));
    await saveSession(db, s);
    // "App killed": load from disk.
    const restored = await getOpenSession(db);
    expect(restored).toEqual(s);
    expect(restored?.rest?.endsAt).toBe(2000 + 90_000);
    expect(restored?.exercises[0].sets).toHaveLength(4);
  });
  it('removing sets or substituting exercises leaves no orphan rows', async () => {
    let s = createSession({ name: 'Free', items: [{ exerciseId: repdbId('bench'), exerciseName: 'Bench', programExerciseId: null, config: defaultSetConfiguration({ setCount: 3 }) }] }, ctx(1));
    await saveSession(db, s);
    s = reduceWorkout(s, { type: 'removeSet', setId: s.exercises[0].sets[2].id }, ctx(2));
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, ctx(3));
    s = reduceWorkout(s, { type: 'substituteExercise', exerciseId: s.exercises[0].id, newExerciseId: repdbId('row'), newName: 'Row' }, ctx(4));
    await saveSession(db, s);
    expect(await loadSession(db, s.id)).toEqual(s);
    const n = await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM set_results');
    expect(n?.n).toBe(2);
  });
  it('history keeps the configuration snapshot even if the program changes later', async () => {
    const pid = await saveProgram(db, { name: 'P', goal: 'strength', level: 'beginner', weeks: 4, days: days() });
    const p = (await getProgram(db, pid))!;
    const pe = p.days[0].exercises[0];
    await completedSession(repdbId('bench'), 60, 10_000, { programExerciseId: pe.id, programId: pid, dayId: p.days[0].id });
    await saveProgram(db, { ...p, days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, config: { ...e.config, startReps: 8 } })) })) });
    const [h] = await exerciseHistory(db, repdbId('bench'));
    expect(h.config.startReps).toBe(3);
    expect(h.sets.map((x) => x.planned.reps)).toEqual([3, 4, 5]);
    expect(await lastLoads(db, repdbId('bench'))).toEqual([60, 60, 60]);
  });
  it('lists sessions by period and deletes them', async () => {
    await completedSession(repdbId('bench'), 40, 1_000);
    const s2 = await completedSession(repdbId('bench'), 42.5, 5_000_000);
    expect((await listSessions(db, { from: 2_000_000 })).map((s) => s.id)).toEqual([s2.id]);
    await deleteSession(db, s2.id);
    expect(await listSessions(db)).toHaveLength(1);
  });
});

describe('session summary data', () => {
  it('finds the previous equivalent session (same program day) only', async () => {
    const a = await completedSession(repdbId('bench'), 60, 10_000, { dayId: 'day-a' });
    await completedSession(repdbId('bench'), 60, 20_000, { dayId: 'day-b' });
    const c = await completedSession(repdbId('bench'), 62.5, 30_000_000, { dayId: 'day-a' });
    expect((await previousEquivalentSession(db, c))?.id).toBe(a.id);
    expect(await previousEquivalentSession(db, a)).toBeNull();
    expect(await previousEquivalentSession(db, { ...c, programDayId: null })).toBeNull();
  });

  it('stores the optional session RPE without touching the sets', async () => {
    const s = await completedSession(repdbId('bench'), 60, 40_000_000);
    await saveSession(db, { ...s, sessionRpe: 7 });
    const back = await loadSession(db, s.id);
    expect(back?.sessionRpe).toBe(7);
    expect(back?.exercises[0].sets.map((x) => x.status)).toEqual(s.exercises[0].sets.map((x) => x.status));
  });
});

describe('records and recommendations', () => {
  it('counts celebrated improvements per session, not first values', async () => {
    const a = await completedSession(repdbId('bench'), 50, 1_000_000);
    await recordSession(db, a);
    const b = await completedSession(repdbId('bench'), 60, 2_000_000);
    await recordSession(db, b);
    const counts = await recordImprovementsBySession(db);
    expect(counts.get(a.id)).toBeUndefined();
    expect(counts.get(b.id)).toBeGreaterThan(0);
  });
  it('stores baselines, detects improvements and rebuilds after deletions', async () => {
    const s1 = await completedSession(repdbId('bench'), 60, 1_000);
    const first = await recordSession(db, s1);
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((r) => !r.improved && r.previous == null)).toBe(true);
    const s2 = await completedSession(repdbId('bench'), 65, 2_000_000);
    const improved = (await recordSession(db, s2)).filter((r) => r.improved);
    expect(improved.map((r) => r.candidate.type)).toContain('max_load');
    expect((await bestRecords(db, repdbId('bench'))).find((r) => r.type === 'max_load')?.value).toBe(65);
    await deleteSession(db, s2.id);
    await rebuildRecords(db, [repdbId('bench')]);
    expect((await bestRecords(db, repdbId('bench'))).find((r) => r.type === 'max_load')?.value).toBe(60);
  });
  it('recommends after sessions and applies only when accepted', async () => {
    const pid = await saveProgram(db, { name: 'P', goal: 'strength', level: 'beginner', weeks: 4, days: days() });
    const p = (await getProgram(db, pid))!;
    const pe = p.days[0].exercises[0];
    // The program ladder has 5 sets; sessions here use a 3-set snapshot. Both completed fully.
    await completedSession(repdbId('bench'), 60, 1_000, { programExerciseId: pe.id, programId: pid });
    const s2 = await completedSession(repdbId('bench'), 60, 2_000_000, { programExerciseId: pe.id, programId: pid });
    const [rec] = await generateRecommendations(db, s2, DEFAULT_ENGINE_OPTIONS);
    expect(rec.kind).toBe('increase_load');
    expect((await getProgram(db, pid))?.days[0].exercises[0].config.startLoad).toBe(60); // untouched
    await resolveRecommendation(db, rec.id, 'accepted');
    expect((await getProgram(db, pid))?.days[0].exercises[0].config.startLoad).toBe(62.5);
    expect((await listRecommendations(db, { status: 'pending' })).length).toBe(0);
  });
  it('rejecting changes nothing; temporary adjustments are consumed, not written', async () => {
    const pid = await saveProgram(db, { name: 'P', goal: 'strength', level: 'beginner', weeks: 4, days: days() });
    const pe = (await getProgram(db, pid))!.days[0].exercises[0];
    const s = await completedSession(repdbId('bench'), 60, 1_000, { programExerciseId: pe.id, programId: pid, reps: [3, 4, 5] });
    await db.run(
      "INSERT INTO progression_recommendations (id, program_id, program_exercise_id, exercise_id, session_id, kind, changes, reason_key, reason_params, confidence, temporary, status, created_at) VALUES ('t1', ?, ?, ?, ?, 'deload', '{\"setCount\":4}', 'accumulated_fatigue', '{}', 'low', 1, 'pending', 1)",
      [pid, pe.id, repdbId('bench'), s.id],
    );
    await resolveRecommendation(db, 't1', 'accepted');
    expect((await getProgram(db, pid))?.days[0].exercises[0].config.setCount).toBe(5);
    const adj = await pendingTemporaryAdjustments(db, repdbId('bench'), pe.id);
    expect(adj.changes).toEqual({ setCount: 4 });
    await consumeTemporaryAdjustments(db, adj.ids);
    expect((await pendingTemporaryAdjustments(db, repdbId('bench'), pe.id)).ids).toEqual([]);
  });
});

describe('preferences and equipment profiles', () => {
  it('validates preferences and falls back to defaults', async () => {
    expect(await loadPreferences(db)).toEqual(DEFAULT_PREFERENCES);
    await savePreferences(db, { units: 'lb', loadStep: 5 });
    await expect(savePreferences(db, { defaultRestSeconds: -1 })).rejects.toThrow();
    await db.run("INSERT INTO user_preferences (key, value, updated_at) VALUES ('textScale', '\"huge\"', 0)");
    const p = await loadPreferences(db);
    expect(p.units).toBe('lb');
    expect(p.textScale).toBe(1);
  });
  it('profiles: seed once, edit, single active', async () => {
    await seedDefaultProfiles(db, { gym: 'Mi gimnasio', home: 'Mi casa', travel: 'Gimnasio de vacaciones', outdoor: 'Aire libre', free: 'Gimnasio sin máquinas' });
    await seedDefaultProfiles(db, { gym: 'X' });
    let ps = await listProfiles(db);
    expect(ps.map((p) => p.name)).toEqual(['Mi gimnasio', 'Mi casa', 'Gimnasio de vacaciones', 'Aire libre', 'Gimnasio sin máquinas']);
    const id = await saveProfile(db, { name: 'Vacaciones', equipment: ['dumbbell', 'not_real'] });
    await setActiveProfile(db, id);
    ps = await listProfiles(db);
    expect(ps.filter((p) => p.isActive).map((p) => p.id)).toEqual([id]);
    expect(ps.find((p) => p.id === id)?.equipment).toEqual(['dumbbell']);
  });
});

describe('backup, restore, export and deletion', () => {
  it('round-trips all user data and never includes the catalog', async () => {
    await savePreferences(db, { units: 'lb' });
    const custom = await saveCustomExercise(db, { name: 'Mío', locale: 'es', primaryMuscles: ['biceps_brachii'], equipment: [] });
    const pid = await saveProgram(db, { name: 'P', goal: 'general', level: 'beginner', weeks: 2, days: days() });
    const s = await completedSession(repdbId('bench'), 60, 1_000);
    await recordSession(db, s);
    const backup = JSON.parse(JSON.stringify(await createBackup(db, '0.1.0')));
    expect(backup.tables.exercises.map((e: { id: string }) => e.id)).toEqual([custom]);

    await deleteAllUserData(db);
    expect(await loadPrograms(db)).toEqual([]);
    expect(await listSessions(db)).toEqual([]);
    expect((await loadPreferences(db)).units).toBe('kg');
    expect((await loadExercises(db)).length).toBe(2); // catalog kept

    await restoreBackup(db, backup);
    expect((await getProgram(db, pid))?.name).toBe('P');
    expect(await loadSession(db, s.id)).toEqual(s);
    expect((await loadPreferences(db)).units).toBe('lb');
    expect((await getExercise(db, custom))?.texts.es?.name).toBe('Mío');
  });
  it('rejects invalid backups atomically', async () => {
    const pid = await saveProgram(db, { name: 'Keep', goal: 'general', level: 'beginner', weeks: 2, days: [] });
    await expect(restoreBackup(db, { format: 'increp.backup', version: 1, tables: { programs: [{ id: 'x', name: 'bad' }] } })).rejects.toThrow();
    expect((await getProgram(db, pid))?.name).toBe('Keep');
    await expect(restoreBackup(db, { format: 'other' })).rejects.toThrow('invalid_backup');
  });
  it('exports CSV with planned and actual values side by side', async () => {
    await completedSession(repdbId('bench'), 60, 1_000, { reps: [3, 2, 5] });
    const { csv, count } = await exportHistory(db);
    expect(count).toBe(1);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[2]).toContain(',partial,4,60,2,2,60,');
  });
});
