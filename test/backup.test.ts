import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, onTestFinished } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { holdLock, migrations, tempFolder } from './helpers.js';

const script = fileURLToPath(new URL('../scripts/backup.mjs', import.meta.url));

/** Runs the script. An empty `databaseFile` leaves the default, data/leave.db under `cwd`. */
function backup(args: string[], databaseFile: string, cwd = tempFolder()) {
  const env = { ...process.env, DATABASE_FILE: databaseFile };
  return spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8', timeout: 20_000 });
}

/** A database as the server has it: open, with one request. */
function serverDatabase(file = join(tempFolder(), 'leave.db')) {
  const { db } = openDatabase(file, migrations);
  onTestFinished(() => db.close());
  const store = new LeaveStore(db, () => new Date('2026-12-01T00:00:00Z'));
  store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' });
  return { db, file };
}

/** The integrity check and every row of every table. */
function contents(file: string) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all();
    return {
      check: db.prepare('PRAGMA integrity_check').all().map((row) => row.integrity_check),
      rows: Object.fromEntries(
        tables.map(({ name }) => [String(name), db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all()]),
      ),
    };
  } finally {
    db.close();
  }
}

describe('backup script', { timeout: 60_000 }, () => {
  it('copies every table of a database the server has open', () => {
    const { file } = serverDatabase();
    const target = join(tempFolder(), 'copy.db');
    const result = backup([target], file);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(target);
    const copy = contents(target);
    expect(copy.check).toEqual(['ok']);
    expect(copy.rows).toEqual(contents(file).rows);
    expect(copy.rows.schema_migrations?.length).toBeGreaterThan(0);
    expect(copy.rows.leave_requests).toHaveLength(1);
  });

  // Windows has no owner, group and other permission bits.
  it.skipIf(process.platform === 'win32')('creates a backup only its owner can read and write', () => {
    const { file } = serverDatabase();
    const target = join(tempFolder(), 'copy.db');
    const result = backup([target], file);
    expect(result.status, result.stderr).toBe(0);
    expect(statSync(target).mode & 0o777).toBe(0o600);
  });

  it('reads data/leave.db under the current folder and takes a relative target', () => {
    const cwd = tempFolder();
    serverDatabase(join(cwd, 'data', 'leave.db'));
    const result = backup(['copy.db'], '', cwd);
    expect(result.status, result.stderr).toBe(0);
    expect(contents(join(cwd, 'copy.db')).rows.leave_requests).toHaveLength(1);
  });

  it.each(['nightly/', 'nightly/.'])('does not take the folder name %s as a file name', (name) => {
    const { file } = serverDatabase();
    const cwd = tempFolder();
    const result = backup([name], file, cwd);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`Backup of ${file} failed`);
    expect(existsSync(join(cwd, 'nightly'))).toBe(false);
  });

  // Windows allows no colon in a file name.
  it.skipIf(process.platform === 'win32')('writes a file for a name SQLite would read as something else', () => {
    const { file } = serverDatabase();
    const cwd = tempFolder();
    const result = backup([':memory:'], file, cwd);
    expect(result.status, result.stderr).toBe(0);
    expect(contents(join(cwd, ':memory:')).rows.leave_requests).toHaveLength(1);
  });

  it('leaves out a write that is not committed', () => {
    const { db, file } = serverDatabase();
    db.exec('BEGIN');
    db.exec("UPDATE leave_requests SET status = 'approved'");
    const target = join(tempFolder(), 'copy.db');
    const result = backup([target], file);
    db.exec('ROLLBACK');
    expect(result.status, result.stderr).toBe(0);
    expect(contents(target).rows.leave_requests?.map((row) => row.status)).toEqual(['pending']);
  });

  it('does not overwrite a file', () => {
    const { file } = serverDatabase();
    const target = join(tempFolder({ 'copy.db': 'keep me' }), 'copy.db');
    const result = backup([target], file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${target} already exists`);
    expect(readFileSync(target, 'utf8')).toBe('keep me');
  });

  it('does not overwrite the database itself or a folder', () => {
    const { file } = serverDatabase();
    const before = readFileSync(file);
    const folder = join(tempFolder(), 'folder');
    mkdirSync(folder);
    for (const target of [file, folder]) {
      const result = backup([target], file);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`${target} already exists`);
    }
    expect(readFileSync(file).equals(before)).toBe(true);
  });

  // Windows needs a privilege to make a symlink.
  it.skipIf(process.platform === 'win32')('does not write through a symlink', () => {
    const { file } = serverDatabase();
    const folder = tempFolder();
    const link = join(folder, 'link.db');
    symlinkSync(join(folder, 'elsewhere.db'), link);
    const result = backup([link], file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${link} already exists`);
    expect(existsSync(join(folder, 'elsewhere.db'))).toBe(false);
  });

  it('fails without a source and creates nothing', () => {
    const folder = tempFolder();
    const source = join(folder, 'missing.db');
    const target = join(folder, 'copy.db');
    const result = backup([target], source);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`Backup of ${source} failed`);
    expect(existsSync(source)).toBe(false);
    expect(existsSync(target)).toBe(false);
  });

  it.each([[[]], [['a.db', 'b.db']]])('prints the usage for the arguments %j', (args) => {
    const cwd = tempFolder();
    const result = backup(args, '', cwd);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Usage: node scripts/backup.mjs <target file>');
    for (const name of args) expect(existsSync(join(cwd, name))).toBe(false);
  });

  it('removes the target when the copy fails', () => {
    const folder = tempFolder();
    const source = join(folder, 'leave.db');
    writeFileSync(source, 'this is not a database, only text. '.repeat(100));
    const target = join(folder, 'copy.db');
    const result = backup([target], source);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('not a database');
    expect(existsSync(target)).toBe(false);
  });

  it('waits while another process holds an exclusive lock', async () => {
    const { file } = serverDatabase();
    const target = join(tempFolder(), 'copy.db');
    await holdLock(file, 'BEGIN EXCLUSIVE', 1500);
    const result = backup([target], file);
    expect(result.status, result.stderr).toBe(0);
    expect(contents(target).rows.leave_requests).toHaveLength(1);
  });
});

describe('README', () => {
  it('says how to back up and restore', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const section = readme.split('\n## Back up and restore\n')[1]?.split('\n## ')[0] ?? '';
    for (const text of ['node scripts/backup.mjs', 'DATABASE_FILE', 'overwrit', 'Stop the server', '-journal', '-wal', '-shm', 'only the user who made']) {
      expect(section).toContain(text);
    }
  });
});
