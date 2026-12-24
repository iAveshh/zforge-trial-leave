# Plan: database backup script (issue-49, #49)

Spec: `zforge-evidence/issue-49/spec.md`. Tier: medium.

Commands: `npm ci` (only if `node_modules/` is missing), `npm test`, `npm run build`. Nothing else. CI also type-checks `test/`, so keep the test code strictly typed. No formatting step, no new dependency or package script.

| Acceptance criterion | Task |
|---|---|
| 1 to 6 | 2 |
| 7 | 1 |
| 8 | 4 |
| 9 | 3 |

## Task 1: the server waits for a lock instead of failing (criterion 7)

Files: `test/helpers.ts`, `test/open.test.ts` (new), `src/db/open.ts`.

Failing test first. Add to `test/helpers.ts` (with `import { spawn } from 'node:child_process';`):

```ts
/** Starts a process that runs `begin` on the database and commits after `ms`. Resolves once it holds the lock. */
export async function holdLock(file: string, begin: string, ms: number): Promise<void> {
  const script = `
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(process.argv[1]);
    db.exec(process.argv[2]);
    process.stdout.write('locked');
    setTimeout(() => { db.exec('COMMIT'); db.close(); }, Number(process.argv[3]));`;
  const child = spawn(process.execPath, ['-e', script, file, begin, String(ms)], { stdio: ['ignore', 'pipe', 'pipe'] });
  onTestFinished(() => void child.kill('SIGKILL'));
  let errors = '';
  child.stderr.on('data', (chunk) => (errors += chunk));
  await new Promise<void>((resolve, reject) => {
    child.stdout.once('data', () => resolve());
    child.once('exit', () => reject(new Error(`no lock: ${errors}`)));
  });
}
```

`test/open.test.ts`:

```ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { holdLock, tempFolder } from './helpers.js';

// A transaction that has read keeps a shared lock: others can read, nobody can commit.
const READING = 'BEGIN; SELECT count(*) FROM a';

describe('openDatabase while another process reads', () => {
  it('lets a write wait for the reader', async () => {
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    const file = join(tempFolder(), 'leave.db');
    const { db } = openDatabase(file, folder);
    await holdLock(file, READING, 1000);
    db.exec('INSERT INTO a VALUES (1)');
    expect(db.prepare('SELECT x FROM a').all().map((row) => row.x)).toEqual([1]);
    db.close();
  });

  it('lets a migration at startup wait for the reader', async () => {
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    const file = join(tempFolder(), 'leave.db');
    openDatabase(file, folder).db.close();
    writeFileSync(join(folder, '002_b.sql'), 'CREATE TABLE b (x);');
    await holdLock(file, READING, 1000);
    const { db, applied } = openDatabase(file, folder);
    expect(applied).toEqual(['002_b.sql']);
    db.close();
  });
});
```

Run `npm test`: both new tests fail with "database is locked".

Implementation, in `openDatabase` (`src/db/open.ts`), inside the `try`, before `migrate`:

```ts
  try {
    // A backup holds a read lock while it copies: a write waits for it instead of failing.
    db.exec('PRAGMA busy_timeout = 5000');
    return { db, applied: migrate(db, migrations) };
```

Run `npm test`: passes. Run `npm run build`: passes.

Commit: `Wait for database locks instead of failing (issue-49)`

## Task 2: the backup script (criteria 1 to 6)

Files: `test/backup.test.ts` (new), `scripts/backup.mjs` (new).

Failing test first, `test/backup.test.ts`:

```ts
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, onTestFinished } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { migrations, tempFolder } from './helpers.js';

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

  it('reads data/leave.db under the current folder and takes a relative target', () => {
    const cwd = tempFolder();
    serverDatabase(join(cwd, 'data', 'leave.db'));
    const result = backup(['copy.db'], '', cwd);
    expect(result.status, result.stderr).toBe(0);
    expect(contents(join(cwd, 'copy.db')).rows.leave_requests).toHaveLength(1);
  });

  it('writes a file for a name SQLite would read as something else', () => {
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
});
```

Run `npm test`: the new tests fail because `scripts/backup.mjs` does not exist.

Implementation, `scripts/backup.mjs`:

```js
// Copies the database, also while the server runs: node scripts/backup.mjs <target file>
import { closeSync, openSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Creates the target as an empty file, which fails if anything is already there. */
function claim(target) {
  try {
    closeSync(openSync(target, 'wx'));
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`${target} already exists and is not overwritten`);
    throw error;
  }
}

function backup(source, target) {
  // Read only, so a missing source is an error and is not created.
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    claim(target);
    try {
      db.prepare('VACUUM INTO ?').run(target);
    } catch (error) {
      rmSync(target, { force: true });
      throw error;
    }
  } finally {
    db.close();
  }
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error('Usage: node scripts/backup.mjs <target file>');
  process.exitCode = 1;
} else {
  const source = process.env.DATABASE_FILE || 'data/leave.db';
  try {
    // A full path, so that SQLite cannot read a name such as ":memory:" as anything but a file.
    backup(source, resolve(args[0]));
    console.log(`Backed up to ${resolve(args[0])}`);
  } catch (error) {
    console.error(`Backup of ${source} failed: ${error.message}`);
    process.exitCode = 1;
  }
}
```

Run `npm test`: passes. Run `npm run build`: passes.

Commit: `Add a script that backs up the database (issue-49)`

## Task 3: the script waits for the server's writes (criterion 9)

Files: `test/backup.test.ts`, `scripts/backup.mjs`.

Failing test first: add `holdLock` to the import from `./helpers.js`, and inside the `describe`:

```ts
  it('waits while another process holds an exclusive lock', async () => {
    const { file } = serverDatabase();
    const target = join(tempFolder(), 'copy.db');
    await holdLock(file, 'BEGIN EXCLUSIVE', 1500);
    const result = backup([target], file);
    expect(result.status, result.stderr).toBe(0);
    expect(contents(target).rows.leave_requests).toHaveLength(1);
  });
```

Run `npm test`: it fails with "database is locked".

Implementation, in `backup()` in `scripts/backup.mjs`, as the first statement inside the outer `try`, before `claim(target)`:

```js
    // Wait for a write of the server to finish. The constructor's timeout option is newer than Node 22.13.
    db.exec('PRAGMA busy_timeout = 5000');
```

Run `npm test`: passes. Run `npm run build`: passes.

Commit: `Let the backup wait for a write of the server (issue-49)`

## Task 4: README (criterion 8)

Files: `test/backup.test.ts`, `README.md`.

Failing test first, at the end of `test/backup.test.ts`:

```ts
describe('README', () => {
  it('says how to back up and restore', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const section = readme.split('\n## Back up and restore\n')[1]?.split('\n## ')[0] ?? '';
    for (const text of ['node scripts/backup.mjs', 'DATABASE_FILE', 'overwrit', 'Stop the server', '-journal', '-wal', '-shm']) {
      expect(section).toContain(text);
    }
  });
});
```

Run `npm test`: it fails (no such section).

Implementation in `README.md`. In the Folders table, change the `scripts/` line to `| `scripts/` | the sandbox deploy and the database backup |`. Add this section before `## Sandbox deploy`:

````markdown
## Back up and restore

To copy the database, also while the server runs:

    node scripts/backup.mjs <target file>

The script reads the file named by `DATABASE_FILE` (default `data/leave.db`), so give it the same value as the server, and run it from the same folder if that is a relative path. The target's folder must exist. It never overwrites: if anything is already at the target, it stops and changes nothing.

A backup counts only if the script exited with 0. A backup that was killed can leave an incomplete file behind. After a server crash the script can fail until the server has opened the database again.

A backup holds all the data, so keep it as carefully as the database. Inside the repository, only `data/` is ignored by git.

To restore:

1. Stop the server.
2. Move the current database file into a separate folder, together with any `-journal`, `-wal` or `-shm` file of the same name, and keep all their names. A leftover journal must not be applied to the restored file, and the old database may need its journal to be readable.
3. Copy the backup to the database file's path.
4. Start the server. It applies any newer migrations. It does not start if the backup holds migrations that this version of the code lacks.
````

Run `npm test`: passes. Run `npm run build`: passes.

Commit: `Describe backup and restore in the README (issue-49)`

## Final check

Run `npm test` (passes), then `npm run build` (passes).
