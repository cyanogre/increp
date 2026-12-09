/**
 * Exercise repository: catalog + custom exercises, favorites, exclusions and
 * habitual configuration.
 */
import { sanitizeSetConfiguration } from '@/domain/ladder';
import { newId } from '@/domain/ids';
import type { Exercise, ExerciseText, SetConfiguration, TrackingMode } from '@/domain/types';
import { bool, int, json, type Db } from '../db';

export const CUSTOM_PREFIX = 'custom:';
export const REPDB_PREFIX = 'repdb:';

export const repdbId = (slug: string) => `${REPDB_PREFIX}${slug}`;
export const isCustomId = (id: string) => id.startsWith(CUSTOM_PREFIX);

interface ExerciseRow {
  id: string;
  source: 'repdb' | 'custom';
  source_id: string | null;
  source_version: string | null;
  category: string | null;
  force_type: string | null;
  mechanic: string | null;
  difficulty: string | null;
  body_part: string | null;
  variation_group: string | null;
  met: number | null;
  is_unilateral: number;
  is_bodyweight: number;
  tracking: TrackingMode;
  image_start: string | null;
  image_peak: string | null;
  image_main: string | null;
  custom_image_uri: string | null;
  goals: string;
  based_on: string | null;
  deprecated: number;
  created_at: number;
  updated_at: number;
}

interface TranslationRow {
  exercise_id: string;
  locale: string;
  name: string;
  aliases: string;
  description: string | null;
  instructions: string;
  tips: string;
}

function rowToExercise(r: ExerciseRow): Exercise {
  return {
    id: r.id,
    source: r.source,
    sourceId: r.source_id,
    sourceVersion: r.source_version,
    category: r.category as Exercise['category'],
    forceType: r.force_type as Exercise['forceType'],
    mechanic: r.mechanic as Exercise['mechanic'],
    difficulty: r.difficulty as Exercise['difficulty'],
    bodyPart: r.body_part,
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: [],
    tags: [],
    goals: json<string[]>(r.goals, []),
    variationGroup: r.variation_group,
    isUnilateral: bool(r.is_unilateral),
    isBodyweight: bool(r.is_bodyweight),
    met: r.met,
    tracking: r.tracking === 'time' ? 'time' : 'reps',
    images: {
      start: r.image_start ?? undefined,
      peak: r.image_peak ?? undefined,
      main: r.image_main ?? undefined,
      customUri: r.custom_image_uri ?? undefined,
    },
    texts: {},
    basedOn: r.based_on,
    deprecated: bool(r.deprecated),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function rowToText(t: TranslationRow): ExerciseText {
  return {
    name: t.name,
    aliases: json<string[]>(t.aliases, []),
    description: t.description,
    instructions: json<string[]>(t.instructions, []),
    tips: json<string[]>(t.tips, []),
  };
}

/** Load exercises (all, or a subset) with every relation assembled. */
export async function loadExercises(db: Db, ids?: string[]): Promise<Exercise[]> {
  const filter = ids ? `WHERE id IN (SELECT value FROM json_each(?))` : '';
  const relFilter = ids ? `WHERE exercise_id IN (SELECT value FROM json_each(?))` : '';
  const p = ids ? [JSON.stringify(ids)] : [];
  const rows = await db.all<ExerciseRow>(`SELECT * FROM exercises ${filter}`, p);
  const map = new Map<string, Exercise>();
  for (const r of rows) map.set(r.id, rowToExercise(r));
  for (const t of await db.all<TranslationRow>(`SELECT * FROM exercise_translations ${relFilter}`, p)) {
    const e = map.get(t.exercise_id);
    if (e) e.texts[t.locale] = rowToText(t);
  }
  for (const m of await db.all<{ exercise_id: string; muscle_id: string; role: string }>(
    `SELECT * FROM exercise_muscles ${relFilter} ORDER BY rowid`,
    p,
  )) {
    const e = map.get(m.exercise_id);
    if (!e) continue;
    (m.role === 'primary' ? e.primaryMuscles : e.secondaryMuscles).push(m.muscle_id);
  }
  for (const q of await db.all<{ exercise_id: string; equipment_id: string }>(
    `SELECT * FROM exercise_equipment ${relFilter} ORDER BY rowid`,
    p,
  )) {
    map.get(q.exercise_id)?.equipment.push(q.equipment_id);
  }
  for (const t of await db.all<{ exercise_id: string; tag: string }>(`SELECT * FROM exercise_tags ${relFilter}`, p)) {
    map.get(t.exercise_id)?.tags.push(t.tag);
  }
  return [...map.values()];
}

export async function getExercise(db: Db, id: string): Promise<Exercise | null> {
  return (await loadExercises(db, [id]))[0] ?? null;
}

// ---------------------------------------------------------------------------
// Writing (shared by the catalog importer and custom exercises)
// ---------------------------------------------------------------------------

export async function writeExerciseRelations(
  db: Db,
  e: Pick<Exercise, 'id' | 'primaryMuscles' | 'secondaryMuscles' | 'equipment' | 'tags'>,
): Promise<void> {
  await db.run('DELETE FROM exercise_muscles WHERE exercise_id = ?', [e.id]);
  await db.run('DELETE FROM exercise_equipment WHERE exercise_id = ?', [e.id]);
  await db.run('DELETE FROM exercise_tags WHERE exercise_id = ?', [e.id]);
  const seen = new Set<string>();
  for (const m of e.primaryMuscles) {
    if (seen.has(m)) continue;
    seen.add(m);
    await db.run('INSERT INTO exercise_muscles (exercise_id, muscle_id, role) VALUES (?, ?, ?)', [e.id, m, 'primary']);
  }
  for (const m of e.secondaryMuscles) {
    if (seen.has(m)) continue;
    seen.add(m);
    await db.run('INSERT INTO exercise_muscles (exercise_id, muscle_id, role) VALUES (?, ?, ?)', [e.id, m, 'secondary']);
  }
  for (const q of [...new Set(e.equipment)])
    await db.run('INSERT INTO exercise_equipment (exercise_id, equipment_id) VALUES (?, ?)', [e.id, q]);
  for (const t of [...new Set(e.tags)]) await db.run('INSERT INTO exercise_tags (exercise_id, tag) VALUES (?, ?)', [e.id, t]);
}

export async function writeTranslation(
  db: Db,
  exerciseId: string,
  locale: string,
  text: ExerciseText,
  origin: 'catalog' | 'user',
): Promise<void> {
  await db.run(
    `INSERT INTO exercise_translations (exercise_id, locale, origin, name, aliases, description, instructions, tips)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(exercise_id, locale) DO UPDATE SET
       origin = excluded.origin, name = excluded.name, aliases = excluded.aliases,
       description = excluded.description, instructions = excluded.instructions, tips = excluded.tips`,
    [
      exerciseId,
      locale,
      origin,
      text.name,
      JSON.stringify(text.aliases ?? []),
      text.description,
      JSON.stringify(text.instructions ?? []),
      JSON.stringify(text.tips ?? []),
    ],
  );
}

export interface CustomExerciseInput {
  id?: string;
  name: string;
  locale: string;
  aliases?: string[];
  description?: string | null;
  instructions?: string[];
  tips?: string[];
  category?: Exercise['category'];
  forceType?: Exercise['forceType'];
  mechanic?: Exercise['mechanic'];
  difficulty?: Exercise['difficulty'];
  bodyPart?: string | null;
  primaryMuscles: string[];
  secondaryMuscles?: string[];
  equipment: string[];
  isUnilateral?: boolean;
  tracking?: TrackingMode;
  customImageUri?: string | null;
  basedOn?: string | null;
}

export async function saveCustomExercise(db: Db, input: CustomExerciseInput, now = Date.now()): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('exercise_name_required');
  if (input.id && !isCustomId(input.id)) throw new Error('catalog_exercises_are_read_only');
  const id = input.id ?? `${CUSTOM_PREFIX}${newId()}`;
  await db.transaction(async (tx) => {
    const exists = await tx.first('SELECT id FROM exercises WHERE id = ?', [id]);
    const values = [
      input.category ?? 'strength',
      input.forceType ?? null,
      input.mechanic ?? null,
      input.difficulty ?? null,
      input.bodyPart ?? null,
      int(input.isUnilateral ?? false),
      int(input.equipment.length === 0),
      input.tracking ?? 'reps',
      input.customImageUri ?? null,
      input.basedOn ?? null,
      now,
    ];
    if (exists) {
      await tx.run(
        `UPDATE exercises SET category = ?, force_type = ?, mechanic = ?, difficulty = ?, body_part = ?,
           is_unilateral = ?, is_bodyweight = ?, tracking = ?, custom_image_uri = ?, based_on = ?, updated_at = ?
         WHERE id = ?`,
        [...values, id],
      );
    } else {
      await tx.run(
        `INSERT INTO exercises (category, force_type, mechanic, difficulty, body_part, is_unilateral, is_bodyweight,
           tracking, custom_image_uri, based_on, updated_at, id, source, source_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'custom', ?, ?)`,
        [...values, id, id, now],
      );
    }
    await writeTranslation(
      tx,
      id,
      input.locale,
      {
        name,
        aliases: (input.aliases ?? []).map((a) => a.trim()).filter(Boolean),
        description: input.description?.trim() || null,
        instructions: (input.instructions ?? []).map((s) => s.trim()).filter(Boolean),
        tips: (input.tips ?? []).map((s) => s.trim()).filter(Boolean),
      },
      'user',
    );
    await writeExerciseRelations(tx, {
      id,
      primaryMuscles: input.primaryMuscles,
      secondaryMuscles: input.secondaryMuscles ?? [],
      equipment: input.equipment,
      tags: [],
    });
  });
  return id;
}

/** Add or replace a user translation of any exercise (catalog included). */
export async function saveUserTranslation(db: Db, exerciseId: string, locale: string, text: ExerciseText): Promise<void> {
  await writeTranslation(db, exerciseId, locale, text, 'user');
}

/**
 * Delete a custom exercise. If programs or history reference it, it is only
 * hidden (so history stays intact); otherwise it is removed.
 */
export async function deleteCustomExercise(db: Db, id: string, now = Date.now()): Promise<'deleted' | 'hidden'> {
  if (!isCustomId(id)) throw new Error('catalog_exercises_are_read_only');
  return db.transaction(async (tx) => {
    const used =
      (await tx.first('SELECT 1 FROM program_exercises WHERE exercise_id = ? LIMIT 1', [id])) ||
      (await tx.first('SELECT 1 FROM session_exercises WHERE exercise_id = ? LIMIT 1', [id]));
    if (used) {
      await tx.run('UPDATE exercises SET deprecated = 1, updated_at = ? WHERE id = ?', [now, id]);
      return 'hidden' as const;
    }
    await tx.run('DELETE FROM exercise_favorites WHERE exercise_id = ?', [id]);
    await tx.run('DELETE FROM exercise_exclusions WHERE exercise_id = ?', [id]);
    await tx.run('DELETE FROM exercise_defaults WHERE exercise_id = ?', [id]);
    await tx.run('DELETE FROM exercises WHERE id = ?', [id]);
    return 'deleted' as const;
  });
}

// ---------------------------------------------------------------------------
// Favorites, exclusions, habitual configuration
// ---------------------------------------------------------------------------

export async function listFavorites(db: Db): Promise<string[]> {
  return (await db.all<{ exercise_id: string }>('SELECT exercise_id FROM exercise_favorites ORDER BY created_at DESC')).map(
    (r) => r.exercise_id,
  );
}

export async function setFavorite(db: Db, id: string, on: boolean, now = Date.now()): Promise<void> {
  if (on) await db.run('INSERT OR IGNORE INTO exercise_favorites (exercise_id, created_at) VALUES (?, ?)', [id, now]);
  else await db.run('DELETE FROM exercise_favorites WHERE exercise_id = ?', [id]);
}

export async function listExclusions(db: Db): Promise<string[]> {
  return (await db.all<{ exercise_id: string }>('SELECT exercise_id FROM exercise_exclusions')).map((r) => r.exercise_id);
}

export async function setExcluded(db: Db, id: string, on: boolean, now = Date.now()): Promise<void> {
  if (on) await db.run('INSERT OR IGNORE INTO exercise_exclusions (exercise_id, created_at) VALUES (?, ?)', [id, now]);
  else await db.run('DELETE FROM exercise_exclusions WHERE exercise_id = ?', [id]);
}

export async function getExerciseDefault(db: Db, id: string): Promise<SetConfiguration | null> {
  const row = await db.first<{ config: string }>('SELECT config FROM exercise_defaults WHERE exercise_id = ?', [id]);
  return row ? sanitizeSetConfiguration(json(row.config, {})) : null;
}

export async function setExerciseDefault(db: Db, id: string, config: SetConfiguration, now = Date.now()): Promise<void> {
  await db.run(
    `INSERT INTO exercise_defaults (exercise_id, config, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(exercise_id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at`,
    [id, JSON.stringify(sanitizeSetConfiguration(config)), now],
  );
}
