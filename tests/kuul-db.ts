import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { LockedDb } from '../worker/src/locked.ts';

const MIGRATIONS = new URL('../migrations/', import.meta.url);
const SCHEMA = readdirSync(MIGRATIONS).sort().map((f) => readFileSync(new URL(f, MIGRATIONS), 'utf8')).join('\n');

/** The snow globe's D1 in memory, with its own migrations. */
export function kuulDb(): LockedDb & { sql: DatabaseSync } {
  const sql = new DatabaseSync(':memory:');
  sql.exec(SCHEMA);
  return {
    sql,
    prepare: (text) => ({ bind: (...values) => ({
      run: () => Promise.resolve({ meta: { changes: Number(sql.prepare(text).run(...values).changes) } }),
      first: <T>() => Promise.resolve((sql.prepare(text).get(...values) as T | undefined) ?? null),
    }) }),
  };
}
