/**
 * User-facing data operations: backup, restore, history export and deleting
 * everything. Files only leave the device through the system share sheet or a
 * download the user starts.
 */
import Constants from 'expo-constants';
import { createBackup, deleteAllUserData, exportHistory, restoreBackup, type RestoreResult } from '@/data/backup';
import { seedDefaultProfiles } from '@/data/repos/equipment';
import { loadPreferences } from '@/data/repos/preferences';
import { getOpenSession } from '@/data/repos/sessions';
import i18n, { currentLanguage, initI18n } from '@/i18n';
import { exportTextFile, pickTextFile, timestampForFile } from '@/services/files';
import { getDb, useApp } from './app';
import { useLibrary } from './library';
import { useSummary } from './summary';
import { useWorkout } from './workout';

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';

export async function backupToFile(): Promise<void> {
  const backup = await createBackup(getDb(), APP_VERSION);
  await exportTextFile(`increp-backup-${timestampForFile()}.json`, JSON.stringify(backup), 'application/json');
}

/** Lets the user pick a backup file. Null when cancelled; throws `invalid_backup` on unreadable files. */
export async function pickBackupFile(): Promise<unknown | null> {
  const text = await pickTextFile(['application/json', 'text/plain', '*/*']);
  if (text == null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('invalid_backup');
  }
}

/** Replaces all user data with the backup (atomic) and reloads app state. */
export async function applyBackup(raw: unknown): Promise<RestoreResult> {
  await useWorkout.getState().flush();
  const res = await restoreBackup(getDb(), raw);
  await reloadUserState();
  return res;
}

export async function exportHistoryFile(kind: 'csv' | 'json'): Promise<number> {
  const { csv, json, count } = await exportHistory(getDb());
  const stamp = timestampForFile();
  if (kind === 'csv') await exportTextFile(`increp-sets-${stamp}.csv`, csv, 'text/csv');
  else await exportTextFile(`increp-sessions-${stamp}.json`, JSON.stringify(json, null, 2), 'application/json');
  return count;
}

/** Deletes every piece of user data on this device. The exercise catalog stays. */
export async function deleteEverything(): Promise<void> {
  await useWorkout.getState().flush();
  await deleteAllUserData(getDb());
  await reloadUserState();
}

/** Re-reads everything derived from user data after a bulk change. */
async function reloadUserState(): Promise<void> {
  const db = getDb();
  const prefs = await loadPreferences(db);
  initI18n(prefs.locale);
  useApp.getState().setBoot({ prefs });
  const presetNames = i18n.t('settings.presetProfiles', { returnObjects: true }) as Record<string, string>;
  await seedDefaultProfiles(db, presetNames);
  await Promise.all([useApp.getState().refreshProfiles(), useApp.getState().refreshLists(), useLibrary.getState().load(db, currentLanguage())]);
  useWorkout.getState().clear();
  useSummary.getState().set(null, null);
  const open = await getOpenSession(db);
  if (open) useWorkout.getState().restore(open);
  useApp.getState().touch();
}
