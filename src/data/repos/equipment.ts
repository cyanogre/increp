/**
 * Equipment profiles ("My gym", "Home", "Holiday gym", "Outdoors"...).
 * Switching profiles only filters suggestions; it never edits programs.
 */
import { newId } from '@/domain/ids';
import { ALL_EQUIPMENT, DEFAULT_EQUIPMENT_PROFILES } from '@/domain/taxonomy';
import { bool, type Db } from '../db';

export interface EquipmentProfile {
  id: string;
  name: string;
  presetKey: string | null;
  isActive: boolean;
  position: number;
  equipment: string[];
}

export async function listProfiles(db: Db): Promise<EquipmentProfile[]> {
  const rows = await db.all<{ id: string; name: string; preset_key: string | null; is_active: number; position: number }>(
    'SELECT * FROM equipment_profiles ORDER BY position, created_at',
  );
  const items = await db.all<{ profile_id: string; equipment_id: string }>('SELECT * FROM equipment_profile_items');
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    presetKey: r.preset_key,
    isActive: bool(r.is_active),
    position: r.position,
    equipment: items.filter((i) => i.profile_id === r.id).map((i) => i.equipment_id),
  }));
}

export async function seedDefaultProfiles(db: Db, names: Record<string, string>, now = Date.now()): Promise<void> {
  const count = await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM equipment_profiles');
  if ((count?.n ?? 0) > 0) return;
  await db.transaction(async (tx) => {
    for (const [i, p] of DEFAULT_EQUIPMENT_PROFILES.entries()) {
      const id = newId();
      await tx.run(
        'INSERT INTO equipment_profiles (id, name, preset_key, is_active, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, names[p.key] ?? p.key, p.key, i === 0 ? 1 : 0, i, now, now],
      );
      for (const e of p.equipment) await tx.run('INSERT INTO equipment_profile_items (profile_id, equipment_id) VALUES (?, ?)', [id, e]);
    }
  });
}

export async function saveProfile(
  db: Db,
  input: { id?: string; name: string; equipment: string[] },
  now = Date.now(),
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('profile_name_required');
  const id = input.id ?? newId();
  const valid = input.equipment.filter((e) => ALL_EQUIPMENT.includes(e));
  await db.transaction(async (tx) => {
    const exists = await tx.first('SELECT id FROM equipment_profiles WHERE id = ?', [id]);
    if (exists) await tx.run('UPDATE equipment_profiles SET name = ?, updated_at = ? WHERE id = ?', [name, now, id]);
    else {
      const pos = await tx.first<{ p: number | null }>('SELECT MAX(position) AS p FROM equipment_profiles');
      await tx.run(
        'INSERT INTO equipment_profiles (id, name, preset_key, is_active, position, created_at, updated_at) VALUES (?, ?, NULL, 0, ?, ?, ?)',
        [id, name, (pos?.p ?? -1) + 1, now, now],
      );
    }
    await tx.run('DELETE FROM equipment_profile_items WHERE profile_id = ?', [id]);
    for (const e of [...new Set(valid)]) await tx.run('INSERT INTO equipment_profile_items (profile_id, equipment_id) VALUES (?, ?)', [id, e]);
  });
  return id;
}

export async function setActiveProfile(db: Db, id: string | null): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('UPDATE equipment_profiles SET is_active = 0');
    if (id) await tx.run('UPDATE equipment_profiles SET is_active = 1 WHERE id = ?', [id]);
  });
}

export async function deleteProfile(db: Db, id: string): Promise<void> {
  await db.run('DELETE FROM equipment_profiles WHERE id = ?', [id]);
}
