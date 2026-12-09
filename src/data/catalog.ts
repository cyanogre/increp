/**
 * Catalog import into SQLite.
 *
 * The normalized catalog (produced at build time by
 * scripts/catalog/sync-repdb.mjs) is upserted into the database. The import:
 *  - is idempotent and versioned (skips when the version is already stored),
 *  - keeps the original RepDB identifiers and records the source/version,
 *  - never touches custom exercises nor user-made translations,
 *  - never deletes exercises that disappeared upstream: they are marked as
 *    deprecated so programs and history that reference them keep working.
 */
import { EQUIPMENT_GROUPS, MUSCLES } from '@/domain/taxonomy';
import type { Db } from './db';
import { repdbId, writeExerciseRelations, writeTranslation } from './repos/exercises';

export interface CatalogExercise {
  sourceId: string;
  names: Record<string, string>;
  descriptions: Record<string, string | null>;
  instructions: Record<string, string[]>;
  tips: Record<string, string[]>;
  category: string | null;
  forceType: string | null;
  mechanic: string | null;
  difficulty: string | null;
  bodyPart: string | null;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  goals: string[];
  tags: string[];
  variationGroup: string | null;
  met: number | null;
  isUnilateral: boolean;
  isBodyweight: boolean;
  tracking: 'reps' | 'time';
  images: { start?: string; peak?: string; main?: string };
}

export interface CatalogFile {
  source: 'repdb';
  name: string;
  version: string;
  license: string;
  url: string;
  locales: string[];
  exercises: CatalogExercise[];
}

export async function seedTaxonomy(db: Db): Promise<void> {
  for (const m of MUSCLES) {
    await db.run(
      `INSERT INTO muscles (id, muscle_group, deep) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET muscle_group = excluded.muscle_group, deep = excluded.deep`,
      [m.id, m.group, m.deep ? 1 : 0],
    );
  }
  for (const [group, ids] of Object.entries(EQUIPMENT_GROUPS)) {
    for (const id of ids) {
      await db.run(
        `INSERT INTO equipment (id, equipment_group) VALUES (?, ?)
         ON CONFLICT(id) DO UPDATE SET equipment_group = excluded.equipment_group`,
        [id, group],
      );
    }
  }
}

export async function getCatalogVersion(db: Db, source = 'repdb'): Promise<string | null> {
  const row = await db.first<{ version: string }>('SELECT version FROM catalog_sources WHERE id = ?', [source]);
  return row?.version ?? null;
}

export interface CatalogImportResult {
  skipped: boolean;
  inserted: number;
  updated: number;
  deprecated: number;
}

export async function importCatalog(db: Db, catalog: CatalogFile, now = Date.now(), force = false): Promise<CatalogImportResult> {
  const current = await getCatalogVersion(db, catalog.source);
  if (!force && current === catalog.version) return { skipped: true, inserted: 0, updated: 0, deprecated: 0 };

  return db.transaction(async (tx) => {
    await seedTaxonomy(tx);
    const existing = new Set(
      (await tx.all<{ source_id: string }>("SELECT source_id FROM exercises WHERE source = 'repdb'")).map((r) => r.source_id),
    );
    let inserted = 0;
    let updated = 0;
    const incoming = new Set<string>();
    for (const e of catalog.exercises) {
      if (!e.sourceId || !e.names.en) continue;
      incoming.add(e.sourceId);
      const id = repdbId(e.sourceId);
      const params = [
        catalog.version,
        e.category,
        e.forceType,
        e.mechanic,
        e.difficulty,
        e.bodyPart,
        e.variationGroup,
        e.met,
        e.isUnilateral ? 1 : 0,
        e.isBodyweight ? 1 : 0,
        e.tracking,
        e.images.start ?? null,
        e.images.peak ?? null,
        e.images.main ?? null,
        JSON.stringify(e.goals ?? []),
        now,
      ];
      if (existing.has(e.sourceId)) {
        await tx.run(
          `UPDATE exercises SET source_version = ?, category = ?, force_type = ?, mechanic = ?, difficulty = ?,
             body_part = ?, variation_group = ?, met = ?, is_unilateral = ?, is_bodyweight = ?, tracking = ?,
             image_start = ?, image_peak = ?, image_main = ?, goals = ?, updated_at = ?, deprecated = 0
           WHERE id = ?`,
          [...params, id],
        );
        updated++;
      } else {
        await tx.run(
          `INSERT INTO exercises (source_version, category, force_type, mechanic, difficulty, body_part,
             variation_group, met, is_unilateral, is_bodyweight, tracking, image_start, image_peak, image_main,
             goals, updated_at, id, source, source_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'repdb', ?, ?)`,
          [...params, id, e.sourceId, now],
        );
        inserted++;
      }
      // Translations: only overwrite catalog-origin rows, never user ones.
      const userLocales = new Set(
        (
          await tx.all<{ locale: string }>("SELECT locale FROM exercise_translations WHERE exercise_id = ? AND origin = 'user'", [id])
        ).map((r) => r.locale),
      );
      for (const locale of catalog.locales) {
        const name = e.names[locale];
        if (!name || userLocales.has(locale)) continue;
        // The other languages' names act as alternative names for search.
        const aliases = Object.entries(e.names)
          .filter(([l, n]) => l !== locale && n && n !== name)
          .map(([, n]) => n);
        await writeTranslation(
          tx,
          id,
          locale,
          {
            name,
            aliases,
            description: e.descriptions[locale] ?? null,
            instructions: e.instructions[locale] ?? [],
            tips: e.tips[locale] ?? [],
          },
          'catalog',
        );
      }
      await writeExerciseRelations(tx, {
        id,
        primaryMuscles: e.primaryMuscles,
        secondaryMuscles: e.secondaryMuscles,
        equipment: e.equipment,
        tags: e.tags,
      });
    }
    let deprecated = 0;
    for (const sid of existing) {
      if (incoming.has(sid)) continue;
      await tx.run('UPDATE exercises SET deprecated = 1, updated_at = ? WHERE id = ?', [now, repdbId(sid)]);
      deprecated++;
    }
    await tx.run(
      `INSERT INTO catalog_sources (id, name, version, license, url, exercise_count, imported_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, version = excluded.version, license = excluded.license,
         url = excluded.url, exercise_count = excluded.exercise_count, imported_at = excluded.imported_at`,
      [catalog.source, catalog.name, catalog.version, catalog.license, catalog.url, incoming.size, now],
    );
    return { skipped: false, inserted, updated, deprecated };
  });
}
