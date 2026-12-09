/// <reference types="node" />
/** node:sqlite driver used by the persistence tests (same SQL as the app). */
import { DatabaseSync } from 'node:sqlite';
import { createDb, type Db, type RawDriver, type SqlParams } from '../db';

export function openMemoryDb(): Db {
  const raw = new DatabaseSync(':memory:');
  const plain = <T>(r: unknown) => (r == null ? null : ({ ...(r as object) } as T));
  const driver: RawDriver = {
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params: SqlParams) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    all: async <T>(sql: string, params: SqlParams) => raw.prepare(sql).all(...params).map((r) => plain<T>(r) as T),
    first: async <T>(sql: string, params: SqlParams) => plain<T>(raw.prepare(sql).get(...params)),
  };
  return createDb(driver);
}
