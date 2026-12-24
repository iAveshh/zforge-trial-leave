# Plan: give each person a yearly allowance (issue-25, #25)

Tier: medium. Spec: `zforge-evidence/issue-25/spec.md`. Acceptance criteria below are cited as AC1 to AC6.

**Approach.** One new migration adds `people.allowance_days`, the store maps it to `Person.allowanceDays`, and `GET /api/people` returns it without any change to `src/web/`. No new dependency.

**Commands.** Only `npm ci` (once, if `node_modules` is missing), `npm test` and `npm run build`. zforge commits or pushes as the run's rules say; the commit message for each task is given below.

**Migration number.** `002` is free now. If `db/migrations/` holds another `002_` file at build time, use the next free number and change the file name in the tests to match.

## Task 1: The database holds the allowance (AC1, AC2, AC4, AC5, AC6)

Files: `test/store.test.ts`, `test/migrate.test.ts`, `db/migrations/002_allowance.sql` (new).

### 1.1 Write the failing tests

In `test/store.test.ts`, add at the end of the file (`openDatabase` and `migrations` are already imported):

```ts
describe('allowance in the database', () => {
  const newDb = () => openDatabase(':memory:', migrations).db;
  const allowances = (db: ReturnType<typeof newDb>) =>
    db
      .prepare('SELECT allowance_days FROM people ORDER BY id')
      .all()
      .map((row) => row.allowance_days);

  it('is 25 days for everybody at the start', () => {
    expect(allowances(newDb())).toEqual([25, 25, 25, 25, 25, 25]);
  });

  it('is 25 days for a person added without one', () => {
    const db = newDb();
    db.exec("INSERT INTO people (id, name, role) VALUES (7, 'Gita Rao', 'employee')");
    expect(allowances(db)[6]).toBe(25);
  });

  it('may be 0, on insert and on update', () => {
    const db = newDb();
    db.exec("INSERT INTO people (id, name, role, allowance_days) VALUES (7, 'Gita Rao', 'employee', 0)");
    db.exec('UPDATE people SET allowance_days = 0 WHERE id = 1');
    expect([allowances(db)[0], allowances(db)[6]]).toEqual([0, 0]);
  });

  it.each([-1, null, 2.5, 'abc'])('refuses %j, on insert and on update', (value) => {
    const db = newDb();
    const insert = db.prepare(
      "INSERT INTO people (id, name, role, allowance_days) VALUES (7, 'Gita Rao', 'employee', ?)",
    );
    expect(() => insert.run(value)).toThrow(/constraint failed/);
    expect(() => db.prepare('UPDATE people SET allowance_days = ? WHERE id = 1').run(value)).toThrow(
      /constraint failed/,
    );
    expect(allowances(db)).toEqual([25, 25, 25, 25, 25, 25]);
  });
});
```

In `test/migrate.test.ts`, change the first import to add `copyFileSync`:

```ts
import { copyFileSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
```

and add inside `describe('openDatabase', ...)`, after the last test:

```ts
  it('gives the people of a first-version database 25 days and keeps its requests', () => {
    const firstVersion = tempFolder();
    copyFileSync(join(migrations, '001_first.sql'), join(firstVersion, '001_first.sql'));
    const file = join(tempFolder(), 'leave.db');
    const old = openDatabase(file, firstVersion);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    const requests = old.db.prepare('SELECT * FROM leave_requests').all();
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toContain('002_allowance.sql');
    expect(db.prepare('SELECT * FROM leave_requests').all()).toEqual(requests);
    expect(db.prepare('SELECT allowance_days FROM people').all().map((row) => row.allowance_days)).toEqual([
      25, 25, 25, 25, 25, 25,
    ]);
    db.close();
  });
```

### 1.2 See them fail

Run `npm test`. Expected: it fails. The new tests in `test/store.test.ts` fail (no column `allowance_days`) and the new test in `test/migrate.test.ts` fails (`002_allowance.sql` is not among the applied files). All older tests pass.

### 1.3 Implement

Create `db/migrations/002_allowance.sql`:

```sql
-- Days of leave a person may take in a year. The type check is needed because SQLite would
-- otherwise keep a fraction or non-numeric text in an INTEGER column.
ALTER TABLE people ADD COLUMN allowance_days INTEGER NOT NULL DEFAULT 25
  CHECK (typeof(allowance_days) = 'integer' AND allowance_days >= 0);
```

Do not edit `001_first.sql`.

### 1.4 Verify

Run `npm test`: all tests pass. Run `npm run build`: passes.

Commit: `Add a yearly allowance column to people (issue-25)`

## Task 2: The store and the API return `allowanceDays` (AC3)

Files: `test/app.test.ts`, `test/store.test.ts`, `src/db/store.ts`.

### 2.1 Write the failing tests

In `test/app.test.ts`, add inside `describe('API', ...)`, after the test `lists people`:

```ts
  it('gives each person an allowance of 25 days', async () => {
    const response = await request('/api/people');
    expect(response.status).toBe(200);
    const people = (await response.json()) as { allowanceDays: unknown }[];
    expect(people.map((person) => person.allowanceDays)).toEqual([25, 25, 25, 25, 25, 25]);
  });
```

In `test/store.test.ts`, add inside `describe('LeaveStore', ...)`, after the test `finds a person, or nothing`:

```ts
  it('reads the allowance the database holds', () => {
    const { db } = openDatabase(':memory:', migrations);
    db.exec('UPDATE people SET allowance_days = 10 WHERE id = 2');
    const store = new LeaveStore(db);
    expect(store.getPerson(2)?.allowanceDays).toBe(10);
    expect(store.listPeople().map((person) => person.allowanceDays)).toEqual([25, 10, 25, 25, 25, 25]);
  });
```

### 2.2 See them fail

Run `npm test`. Expected: the two new tests fail because `allowanceDays` is `undefined`. All other tests pass.

### 2.3 Implement

In `src/db/store.ts`:

Add the field to `Person`:

```ts
export interface Person {
  id: number;
  name: string;
  role: 'employee' | 'manager';
  allowanceDays: number;
}
```

Add one constant above `SELECT_REQUESTS`, so both queries select the same columns:

```ts
const SELECT_PEOPLE = 'SELECT id, name, role, allowance_days FROM people';
```

Replace `toPerson`:

```ts
function toPerson(row: Record<string, SQLOutputValue>): Person {
  return {
    id: Number(row.id),
    name: String(row.name),
    role: row.role as Person['role'],
    allowanceDays: Number(row.allowance_days),
  };
}
```

Replace the two queries:

```ts
  listPeople(): Person[] {
    return this.db.prepare(`${SELECT_PEOPLE} ORDER BY id`).all().map(toPerson);
  }

  getPerson(id: number): Person | undefined {
    const row = this.db.prepare(`${SELECT_PEOPLE} WHERE id = ?`).get(id);
    return row && toPerson(row);
  }
```

Nothing in `src/web/` changes: `GET /api/people` sends the store's people as they are, and the pages do not show the allowance.

### 2.4 Verify

Run `npm test`: all tests pass. Run `npm run build`: passes.

Commit: `Return allowanceDays from the store and GET /api/people (issue-25)`

## Task 3: Name the field in the README (AC3, spec "Docs")

Files: `README.md`. Documentation only, so there is no failing test; the behaviour it describes is covered by Task 2.

In the table under "Pages and API", replace the row

```
| `GET /api/people` | the people |
```

with

```
| `GET /api/people` | the people, each with `allowanceDays`, the days of leave per year |
```

### Verify

Run `npm test`: all tests pass. Run `npm run build`: passes.

Commit: `Document allowanceDays in the README (issue-25)`

## Criteria to tasks

| Criterion | Task | Test |
|---|---|---|
| AC1 new database, everybody 25 | 1 | `is 25 days for everybody at the start` |
| AC2 existing database, 25 and requests unchanged | 1 | `gives the people of a first-version database 25 days and keeps its requests` |
| AC3 API returns `allowanceDays` | 2, 3 | `gives each person an allowance of 25 days`, `reads the allowance the database holds` |
| AC4 negative refused | 1 | `refuses -1, on insert and on update` |
| AC5 0 accepted | 1 | `may be 0, on insert and on update` |
| AC6 `NULL`, fraction, text refused | 1 | `refuses null / 2.5 / "abc", on insert and on update` |

## Rollback

Revert the code and the README but keep `db/migrations/002_allowance.sql`: the server does not start if an applied migration file is missing, and the older code ignores the extra column.
