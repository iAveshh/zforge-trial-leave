import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from './migrate.js';

/** Opens the database file, making its folder if needed, and brings it up to date. */
export function openDatabase(file: string, migrations: string): { db: DatabaseSync; applied: string[] } {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  try {
    // A backup holds a read lock while it copies: a write waits for it instead of failing.
    db.exec('PRAGMA busy_timeout = 5000');
    return { db, applied: migrate(db, migrations) };
  } catch (error) {
    db.close();
    throw error;
  }
}
