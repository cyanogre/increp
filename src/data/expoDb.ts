/**
 * expo-sqlite adapter for the shared Db interface. The repositories never
 * import Expo; only this file does.
 */
import * as SQLite from 'expo-sqlite';
import { createDb, type Db, type RawDriver, type SqlParams } from './db';

export const DATABASE_NAME = 'increp.db';

export async function openAppDatabase(): Promise<Db> {
  const raw = await SQLite.openDatabaseAsync(DATABASE_NAME);
  // WAL is not available on web (OPFS-backed wa-sqlite); ignore failures there.
  try {
    await raw.execAsync('PRAGMA journal_mode = WAL;');
  } catch {
    // not supported on this platform
  }
  await raw.execAsync('PRAGMA foreign_keys = ON;');

  const driver: RawDriver = {
    exec: (sql) => raw.execAsync(sql),
    run: async (sql, params: SqlParams) => {
      const r = await raw.runAsync(sql, params);
      return { changes: r.changes, lastInsertRowId: r.lastInsertRowId };
    },
    all: <T>(sql: string, params: SqlParams) => raw.getAllAsync<T>(sql, params),
    first: <T>(sql: string, params: SqlParams) => raw.getFirstAsync<T>(sql, params),
  };
  return createDb(driver);
}
