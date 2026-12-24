# Plan: keep the start page's database work flat as requests grow (issue-37)

Tier: medium. Spec: `zforge-evidence/issue-37/spec.md`.

The behaviour the spec asks for already holds, so this change adds tests only. No file under `src/` or `db/` changes, and no existing test file changes. If a test below fails against the unchanged source, a goal does not hold: fix only that under `src/` (never `src/leave/days.ts`) and say so in the pull request.

Commands used: `npm ci` (once, if `node_modules` is missing), `npm test`, `npm run build`. `npm run build` compiles `src/` only, so the test files are checked by running them.

## Task 1: a statement counter that counts every execution (criterion 4)

Files: `test/count-statements.test.ts` (new), `test/count-statements.ts` (new; not named `*.test.ts`, so it is not collected as a test).

1. Write the failing test, `test/count-statements.test.ts`:

```ts
import { DatabaseSync } from 'node:sqlite';
import { expect, it, onTestFinished } from 'vitest';
import { countStatements } from './count-statements.js';

it('counts every execution, also repeated ones of one prepared statement, and exec', () => {
  const db = new DatabaseSync(':memory:');
  onTestFinished(() => db.close());
  const executed = countStatements(db);
  const create = 'CREATE TABLE t (n INTEGER)';
  const insert = 'INSERT INTO t (n) VALUES (?)';
  const select = 'SELECT n FROM t ORDER BY n';

  db.exec(create);
  const inserting = db.prepare(insert);
  const selecting = db.prepare(select);
  expect(executed).toEqual([create]); // preparing alone is not an execution

  inserting.run(1);
  inserting.run(2);
  expect(selecting.get()?.n).toBe(1);
  expect(selecting.get()?.n).toBe(1);
  expect(selecting.all()).toHaveLength(2);
  expect(selecting.all()).toHaveLength(2);
  expect([...selecting.iterate()]).toHaveLength(2);
  expect([...selecting.iterate()]).toHaveLength(2);

  expect(executed).toEqual([create, insert, insert, select, select, select, select, select, select]);
});
```

2. Run `npm test`. Expected: fails, `test/count-statements.test.ts` cannot load `./count-statements.js`.
3. Implement `test/count-statements.ts`:

```ts
import type { DatabaseSync } from 'node:sqlite';

const METHODS = ['run', 'get', 'all', 'iterate'] as const;

/**
 * Records the SQL of every execution on the database from now on, and returns the live list.
 * Call it before anything prepares a statement that will be counted.
 */
export function countStatements(db: DatabaseSync): string[] {
  const executed: string[] = [];
  const prepare = db.prepare.bind(db);
  const exec = db.exec.bind(db);
  db.prepare = (...args: Parameters<DatabaseSync['prepare']>) => {
    const statement = prepare(...args);
    for (const method of METHODS) {
      const original = (statement[method] as (...params: unknown[]) => unknown).bind(statement);
      Object.assign(statement, {
        [method]: (...params: unknown[]) => {
          executed.push(args[0]);
          return original(...params);
        },
      });
    }
    return statement;
  };
  db.exec = (sql: string) => {
    executed.push(sql);
    exec(sql);
  };
  // A tag store (newer Node) runs statements without prepare; fail loudly rather than miss them.
  if ('createTagStore' in db) {
    Object.assign(db, {
      createTagStore: () => {
        throw new Error('countStatements does not count tag store executions');
      },
    });
  }
  return executed;
}
```

4. Run `npm test`. Expected: passes.
5. Commit: `test: count every SQL statement execution (issue-37)`

## Task 2: guard the start page at 0, 1 and 5,000 requests (criteria 1, 2, 3)

Files: `test/start-page.test.ts` (new). `src/db/store.ts` is edited only for a temporary check and put back.

1. Write the test, `test/start-page.test.ts`:

```ts
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { countLeaveDays } from '../src/leave/days.js';
import { createApp } from '../src/web/app.js';
import { countStatements } from './count-statements.js';
import { migrations } from './helpers.js';

// The real function, wrapped so that its calls can be counted.
vi.mock('../src/leave/days.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/leave/days.js')>();
  return { ...actual, countLeaveDays: vi.fn(actual.countLeaveDays) };
});

/** Short requests spread over five people, in one transaction. */
function insertRequests(db: DatabaseSync, size: number): void {
  db.exec('BEGIN');
  const insert = db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (?, ?, ?)');
  for (let i = 0; i < size; i += 1) insert.run((i % 5) + 1, '2027-01-04', '2027-01-05');
  db.exec('COMMIT');
}

/** Calls GET / once on a new database holding `size` requests, and reports what that one call did. */
async function visitStartPage(size: number) {
  const { db } = openDatabase(':memory:', migrations);
  const executed = countStatements(db);
  insertRequests(db, size);
  const server = createApp(new LeaveStore(db));
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    executed.length = 0;
    vi.mocked(countLeaveDays).mockClear();
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    const html = await response.text();
    return {
      status: response.status,
      html,
      statements: [...executed],
      dayCounts: vi.mocked(countLeaveDays).mock.calls.length,
    };
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
}

const readsRequests = (sql: string) => /\bleave_requests\b/.test(sql);

describe('the start page', () => {
  it('runs as many statements for 5,000 requests as for none, one of them reading the requests', async () => {
    const counts: number[] = [];
    for (const size of [0, 1, 5000]) {
      const { status, statements } = await visitStartPage(size);
      expect(status).toBe(200);
      expect(statements.filter(readsRequests)).toHaveLength(1);
      counts.push(statements.length);
    }
    expect(counts).toEqual([counts[0], counts[0], counts[0]]);
  }, 30_000); // room for a slow runner; the test makes no claim about time

  it('counts the days of each request once and gives it one row', async () => {
    const { status, html, dayCounts } = await visitStartPage(5000);
    expect(status).toBe(200);
    expect(dayCounts).toBe(5000);
    const rows = html.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
    expect(rows.match(/<tr>/g)).toHaveLength(5000);
  });
});
```

2. Run `npm test`. Expected: passes, because the source already behaves this way.
3. Show that the test can fail. Temporarily, in `listRequests` in `src/db/store.ts`, replace `return rows.map(toRequest);` with:

```ts
return rows.map((row) => {
  this.getPerson(Number(row.person_id));
  toRequest(row);
  return toRequest(row);
});
```

Run `npm test`. Expected: both tests in `test/start-page.test.ts` fail (statement counts differ between sizes; 10,000 day counts instead of 5,000).

4. Put back `return rows.map(toRequest);`. Run `npm test`. Expected: passes. Run `git status`. Expected: `src/db/store.ts` is not listed.
5. Commit: `test: guard the start page's statement count and formatting (issue-37)`

## Task 3: final check (criteria 5 and 6)

Files: none changed.

1. Run `npm test`. Expected: passes, with the existing tests unchanged.
2. Run `npm run build`. Expected: passes.
3. Run `git status`. Expected: nothing under `src/` or `db/` is left uncommitted. Together with Task 2, step 4 (the temporary edit is put back before the commit, and the commits of Tasks 1 and 2 add only files under `test/`), this means `countLeaveDays` and `src/leave/days.ts` are unchanged.
4. No commit.

## Criteria to tasks

| Acceptance criterion | Task |
| --- | --- |
| 1. Same statement count at 0, 1 and 5,000 | 2 |
| 2. Exactly one statement reads `leave_requests` | 2 |
| 3. 5,000 day counts and 5,000 rows | 2 |
| 4. Every execution is counted | 1 |
| 5. `countLeaveDays` unchanged | 2 (step 4), 3 |
| 6. Existing tests unchanged; test and build succeed | 3 |
