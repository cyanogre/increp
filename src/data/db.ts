/**
 * Minimal async database interface shared by the app (expo-sqlite) and the
 * tests (node:sqlite). Repositories depend only on this, never on Expo.
 *
 * All operations are serialized through a mutex so a transaction can never
 * interleave with unrelated writes (expo-sqlite's async transactions would
 * otherwise capture concurrent statements).
 */

export type SqlValue = string | number | null;
export type SqlParams = SqlValue[];

export interface RunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParams): Promise<RunResult>;
  all<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T | null>;
  /** Run `fn` inside BEGIN/COMMIT; rolls back on error. Nested calls reuse the outer transaction. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

/** Low-level driver implemented by each platform adapter. */
export interface RawDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params: SqlParams): Promise<RunResult>;
  all<T>(sql: string, params: SqlParams): Promise<T[]>;
  first<T>(sql: string, params: SqlParams): Promise<T | null>;
}

class Mutex {
  private tail: Promise<void> = Promise.resolve();
  lock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.tail.then(fn, fn);
    this.tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}

export function createDb(driver: RawDriver): Db {
  const mutex = new Mutex();

  // Inside a transaction the lock is already held: operate directly.
  const direct: Db = {
    exec: (sql) => driver.exec(sql),
    run: (sql, params = []) => driver.run(sql, params),
    all: (sql, params = []) => driver.all(sql, params),
    first: (sql, params = []) => driver.first(sql, params),
    transaction: (fn) => fn(direct),
  };

  return {
    exec: (sql) => mutex.lock(() => driver.exec(sql)),
    run: (sql, params = []) => mutex.lock(() => driver.run(sql, params)),
    all: (sql, params = []) => mutex.lock(() => driver.all(sql, params)),
    first: (sql, params = []) => mutex.lock(() => driver.first(sql, params)),
    transaction: (fn) =>
      mutex.lock(async () => {
        await driver.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(direct);
          await driver.exec('COMMIT');
          return result;
        } catch (e) {
          try {
            await driver.exec('ROLLBACK');
          } catch {
            // ignore rollback errors; the original error is more useful
          }
          throw e;
        }
      }),
  };
}

// ---------------------------------------------------------------------------
// Small helpers for (de)serialization
// ---------------------------------------------------------------------------

export function json<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || value === '') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export const bool = (v: unknown): boolean => v === 1 || v === true || v === '1';
export const int = (b: boolean): number => (b ? 1 : 0);

export function placeholders(n: number): string {
  return new Array(n).fill('?').join(',');
}
