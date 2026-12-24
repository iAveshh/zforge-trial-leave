# Plan: add an index on the start date (issue-52, #52)

Spec: `zforge-evidence/issue-52/spec.md`. Tier: medium.

Commands used: `npm ci` (only if `node_modules` is missing), `npm test`, `npm run build`. No formatting step and no other project command.

## Acceptance criteria map

| Criterion | Covered by |
| --- | --- |
| 1. Index `leave_requests_start_date_id` on `start_date`, `id` | Task 1, upgrade test (`PRAGMA index_info`) |
| 2. The unfiltered list uses the index, with no temporary B-tree | Task 1, query plan test |
| 3. A filled database on 001 to 004 gets the index and keeps its requests | Task 1, upgrade test |
| 4. `npm test` and `npm run build` pass | Task 1, final steps |

## Task 1: migration that indexes the start date and id

Files:

- Create: `db/migrations/005_index_start_date.sql`
- Modify: `test/migrate.test.ts` (add one test at the end of `describe('openDatabase', ...)`)
- Modify: `test/store.test.ts` (add one import and one test)
- Modify only if Step 4 shows the index unused: `src/db/store.ts` (`SELECT_REQUESTS` use in `listRequests()`)

Before starting, list `db/migrations/`. If a file numbered 005 already exists, use the next free number for the new file. The tests below do not depend on the number.

### Step 1: write the failing upgrade test

In `test/migrate.test.ts`, inside `describe('openDatabase', ...)`, after the last test. The imports it needs (`readdirSync`, `readFileSync`, `join`, `openDatabase`, `migrations`, `tempFolder`) are already there.

```ts
  it('adds the start date index to a filled database and keeps its requests', () => {
    const file = join(tempFolder(), 'leave.db');
    const names = readdirSync(migrations).filter((name) => /^00[1-4]_/.test(name));
    const before = tempFolder(
      Object.fromEntries(names.map((name) => [name, readFileSync(join(migrations, name), 'utf8')])),
    );
    const old = openDatabase(file, before);
    old.db.exec(`INSERT INTO leave_requests (person_id, start_date, end_date) VALUES
      (1, '2027-02-01', '2027-02-05'), (4, '2027-01-04', '2027-01-08')`);
    const requests = old.db.prepare('SELECT * FROM leave_requests ORDER BY id').all();
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toEqual(expect.arrayContaining([expect.stringMatching(/_index_start_date\.sql$/)]));
    expect(
      db.prepare('PRAGMA index_info(leave_requests_start_date_id)').all().map((row) => row.name),
    ).toEqual(['start_date', 'id']);
    expect(
      db.prepare("SELECT tbl_name FROM sqlite_master WHERE name = 'leave_requests_start_date_id'").get(),
    ).toMatchObject({ tbl_name: 'leave_requests' });
    expect(db.prepare('SELECT * FROM leave_requests ORDER BY id').all()).toEqual(requests);
    db.close();
  });
```

### Step 2: write the failing query plan test

In `test/store.test.ts`, change the first import to:

```ts
import { describe, expect, it, vi } from 'vitest';
```

Add inside `describe('LeaveStore', ...)`:

```ts
  it('reads the unfiltered list in the order of the start date index', () => {
    const { db } = openDatabase(':memory:', migrations);
    const prepare = vi.spyOn(db, 'prepare');
    new LeaveStore(db, today).listRequests();
    expect(prepare).toHaveBeenCalledTimes(1);
    const [sql] = prepare.mock.calls[0]!;
    prepare.mockRestore();

    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((row) => String(row.detail));
    expect(plan.join('\n')).toMatch(/USING (COVERING )?INDEX leave_requests_start_date_id\b/);
    expect(plan.join('\n')).not.toMatch(/TEMP B-TREE/);
    db.close();
  });
```

The SQL is taken from the call `listRequests()` makes, so the test cannot drift from a hand-written copy.

### Step 3: run the tests and see them fail

Run: `npm test`

Expected: exactly the two new tests fail. The upgrade test fails because no applied name ends in `_index_start_date.sql`. The query plan test fails because the plan has no `leave_requests_start_date_id` (it sorts with `USE TEMP B-TREE FOR ORDER BY`). All other tests pass.

### Step 4: add the migration

Create `db/migrations/005_index_start_date.sql` with exactly this content (no `BEGIN` or `COMMIT`; the runner wraps each file in a transaction):

```sql
CREATE INDEX leave_requests_start_date_id ON leave_requests (start_date, id);
```

Run: `npm test`

Expected: all tests pass.

Only if the query plan test still fails because SQLite puts `people` in the outer loop: in `src/db/store.ts`, fix the join order for the unfiltered list and leave the other queries as they are. Replace the `.prepare(...)` line in `listRequests()` with:

```ts
    // CROSS JOIN makes SQLite read leave_requests first, so the start date index gives the order.
    const select = where ? SELECT_REQUESTS : SELECT_REQUESTS.replace('JOIN people', 'CROSS JOIN people');
    return this.db
      .prepare(`${select} ${where} ORDER BY r.start_date, r.id`)
```

The results are the same: it is still an inner join with the same `ON` condition. Run `npm test` again; expected: all tests pass.

### Step 5: build

Run: `npm run build`

Expected: passes.

### Step 6: commit

Stage `db/migrations/005_index_start_date.sql`, `test/migrate.test.ts`, `test/store.test.ts` (and `src/db/store.ts` only if changed).

Commit message: `Add an index on the start date and id of leave requests (#52)`

## Notes for verification

- Another open change may also add a migration numbered 005. Two files with one number stop the server from starting, so whichever merges second takes the next number before merge.
- Rollback after a deploy is a new migration with `DROP INDEX leave_requests_start_date_id;`. An applied migration file must not be removed.
