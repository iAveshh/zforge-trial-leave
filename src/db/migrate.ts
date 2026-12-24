import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

const FILE_NAME = /^(\d{3})_[A-Za-z0-9_-]+\.sql$/;

/** The migration files of a folder in number order. Throws on a bad name or a repeated number. */
function migrationFiles(folder: string): string[] {
  const byNumber = new Map<string, string>();
  const names = readdirSync(folder).sort();
  for (const name of names) {
    const number = FILE_NAME.exec(name)?.[1];
    if (number === undefined) {
      throw new Error(`Migration file name must look like NNN_name.sql: ${name}`);
    }
    const other = byNumber.get(number);
    if (other !== undefined) {
      throw new Error(`Two migrations have the number ${number}: ${other} and ${name}`);
    }
    byNumber.set(number, name);
  }
  // Every number has three digits, so name order is number order.
  return names;
}

function appliedNames(db: DatabaseSync): Set<string> {
  const table = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'").get();
  if (table === undefined) return new Set();
  return new Set(db.prepare('SELECT name FROM schema_migrations').all().map((row) => String(row.name)));
}

/** The number of the newest migration recorded in the database, or 0 when none is. */
export function newestApplied(db: DatabaseSync): number {
  // A recorded name is a file name, so it starts with the migration's number.
  return Math.max(0, ...[...appliedNames(db)].map((name) => Number.parseInt(name, 10)));
}

// Comments, strings and quoted names, in which the words below mean nothing.
const NOT_CODE = /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'[^']*'|"[^"]*"|`[^`]*`|\[[^\]]*\]/g;

/** Throws on a statement that would end or restart the transaction a migration runs in. */
function refuseTransactionStatements(name: string, sql: string): void {
  let inTrigger = false;
  for (const statement of sql.replace(NOT_CODE, ' ').split(';').map((part) => part.trim())) {
    if (inTrigger) {
      // The body's own statements end with ";", so the trigger closes at an END that stands alone.
      inTrigger = !/^END$/i.test(statement);
    } else if (/^CREATE\s+(?:(?:TEMP|TEMPORARY)\s+)?TRIGGER\b/i.test(statement)) {
      inTrigger = true;
    } else if (/^(?:BEGIN|COMMIT|ROLLBACK|END)\b/i.test(statement)) {
      // END is SQLite's other word for COMMIT.
      throw new Error(`Migration ${name} must not have its own BEGIN, COMMIT or ROLLBACK`);
    }
  }
}

function apply(db: DatabaseSync, name: string, sql: string): void {
  db.exec('BEGIN');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, datetime('now'))").run(name);
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // SQLite may have ended the transaction itself. The first error is the one to report.
    }
    throw new Error(`Migration ${name} failed: ${(error as Error).message}`, { cause: error });
  }
}

/** Applies the migrations not yet applied and returns their names. */
export function migrate(db: DatabaseSync, folder: string): string[] {
  const files = migrationFiles(folder);
  const applied = appliedNames(db);
  const missing = [...applied].filter((name) => !files.includes(name));
  if (missing.length > 0) {
    throw new Error(`Applied migrations are missing from ${folder}: ${missing.join(', ')}`);
  }
  const pending = files.filter((name) => !applied.has(name));
  const scripts = pending.map((name) => ({ name, sql: readFileSync(join(folder, name), 'utf8') }));
  for (const { name, sql } of scripts) refuseTransactionStatements(name, sql);
  for (const { name, sql } of scripts) apply(db, name, sql);
  return pending;
}
