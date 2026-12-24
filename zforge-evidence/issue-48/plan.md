# Plan: show the schema version in the health answer (issue-48)

Spec: `zforge-evidence/issue-48/spec.md`. Tier: medium.

**Goal:** `GET /health` answers `{ ok, version, schema }`, where `schema` is the highest migration number recorded in the database, read once when the app is created.

**Approach:** `LeaveStore` gets `schemaVersion()`. `createApp` calls it once and hands the number to the request handler. No migration, no new dependency, and the signature of `createApp` does not change.

**Commands:** `npm test` and `npm run build` only. Run `npm ci` first if `node_modules` is missing.

## Task 1: the store reads the schema number

Files:
- Modify `test/store.test.ts`
- Modify `src/db/store.ts`

1. Write the failing tests. In `test/store.test.ts`, add these imports:

```ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/db/migrate.js';
```

Change the helpers import to `import { migrations, tempFolder } from './helpers.js';` and add at the end of the file:

```ts
describe('schemaVersion', () => {
  it('is the highest recorded number, also when a lower one was applied later', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);', '010_c.sql': 'CREATE TABLE c (x);' });
    migrate(db, folder);
    writeFileSync(join(folder, '005_b.sql'), 'CREATE TABLE b (x);');
    expect(migrate(db, folder)).toEqual(['005_b.sql']);
    // Both runs can fall in the same second, so make the later time of 005 certain.
    db.exec("UPDATE schema_migrations SET applied_at = '2999-01-01 00:00:00' WHERE name = '005_b.sql'");
    expect(new LeaveStore(db).schemaVersion()).toBe(10);
  });

  it('is 0 without a schema_migrations table', () => {
    expect(new LeaveStore(new DatabaseSync(':memory:')).schemaVersion()).toBe(0);
  });

  it('is 0 when the table records nothing', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db, tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' }));
    db.exec('DELETE FROM schema_migrations');
    expect(new LeaveStore(db).schemaVersion()).toBe(0);
  });
});
```

2. Run `npm test`. Expected: the three new tests fail with `schemaVersion is not a function`; all others pass.
3. Implement. In `src/db/store.ts`, add to `LeaveStore`, before `listPeople()`:

```ts
  /** The number of the newest migration recorded in the database, or 0 when none is. */
  schemaVersion(): number {
    // The first migration creates the table.
    const table = this.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'").get();
    if (table === undefined) return 0;
    // A name starts with its three-digit number. MAX of no rows is NULL, which Number() reads as 0.
    const row = this.db.prepare('SELECT MAX(CAST(substr(name, 1, 3) AS INTEGER)) AS newest FROM schema_migrations').get()!;
    return Number(row.newest);
  }
```

4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: read the schema number from the database (issue-48)`

## Task 2: the health answer carries `schema`

Files:
- Modify `test/helpers.ts`
- Modify `test/app.test.ts`
- Modify `test/server.test.ts`
- Modify `src/web/app.ts`

1. Write the failing tests.

In `test/helpers.ts`, change the `node:fs` import to `import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';` and add after `migrations`:

```ts
/** The number of the repository's newest migration, so that a new migration breaks no test. */
export const newestMigration = Math.max(...readdirSync(migrations).map((name) => Number.parseInt(name, 10)));
```

In `test/app.test.ts`, import `{ migrations, newestMigration }` from `./helpers.js`, add `import { DatabaseSync } from 'node:sqlite';` in place of the type-only import of `DatabaseSync`, and replace the test `answers the health check` in `describe('the rest')` with:

```ts
  it('answers the health check', async () => {
    const response = await request('/health');
    expect(response.status).toBe(200);
    // toEqual also fails on any further field, and on a number written as a string.
    expect(await response.json()).toEqual({ ok: true, version, schema: newestMigration });
  });

  it('keeps the schema number it read when the app was created', async () => {
    db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES ('999_later.sql', datetime('now'))").run();
    expect(await (await request('/health')).json()).toEqual({ ok: true, version, schema: newestMigration });
  });

  it('is created on a database with no migration and answers schema 0', async () => {
    const empty = new DatabaseSync(':memory:');
    const app = createApp(new LeaveStore(empty), () => {});
    await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
    try {
      const response = await fetch(`http://127.0.0.1:${(app.address() as AddressInfo).port}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true, version, schema: 0 });
    } finally {
      app.closeAllConnections();
      await new Promise((resolve) => app.close(resolve));
      empty.close();
    }
  });
```

In `test/server.test.ts`, change the helpers import to `import { newestMigration, tempFolder } from './helpers.js';` and the health assertion in `shows the version of its own package.json from any working directory` to:

```ts
    expect(await health.json()).toEqual({ ok: true, version: '9.9.9-<copy>', schema: newestMigration });
```

2. Run `npm test`. Expected: the four health tests above fail because the answer has no `schema`; all others pass.
3. Implement in `src/web/app.ts`.

Change the signature of `handle`:

```ts
async function handle(
  store: LeaveStore,
  schema: number,
  now: () => Date,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
```

Change the health case:

```ts
    case 'GET /health':
      return sendJson(res, 200, { ok: true, version: VERSION, schema });
```

In `createApp`, read the number before `createServer` and pass it on (the signature of `createApp` stays):

```ts
  // Read once: the migrations have run by now, and the health check stays free of the database.
  const schema = store.schemaVersion();
  return createServer((req, res) => {
    logRequest(req, res, log);
    handle(store, schema, now, req, res).catch((error: unknown) => {
```

4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: show the schema number in the health answer (issue-48)`

## Task 3: documentation

Files:
- Modify `docs/api.md` (section `## GET /health`)
- Modify `README.md` (the `GET /health` table row)

Documentation only, so there is no failing test to write first.

1. In `docs/api.md`, keep the sentence "It does not query the database.", add this row under `version` in the response fields table:

```markdown
| `schema` | number | the number of the newest migration recorded in the database, `0` when none is; read when the server starts |
```

and change the example answer to:

```json
{ "ok": true, "version": "0.1.0", "schema": 4 }
```

2. In `README.md`, replace the `GET /health` row with:

```markdown
| `GET /health` | `{"ok": true, "version": "0.1.0", "schema": 4}`, with the version from `package.json` and the number of the newest migration that ran on the database |
```

If a newer migration than `004` is in `db/migrations` by then, use its number in both examples.

3. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
4. Commit: `docs: describe the schema field of the health answer (issue-48)`

## Acceptance criteria coverage

| Criterion | Task and test |
|---|---|
| Up-to-date database: 200 with `schema` of the highest migration, a number | 2: `answers the health check`, and the copied-app test |
| `ok` and `version` unchanged, no other fields | 2: `toEqual` in `answers the health check` |
| Highest number, also when a lower one was applied later | 1: `is the highest recorded number, ...` |
| No migration and no table: app created, `schema` 0 | 1: `is 0 without a schema_migrations table`; 2: `is created on a database with no migration ...` |
| A migration recorded after creation changes nothing | 2: `keeps the schema number it read ...` |
| `docs/api.md` and `README.md` describe `schema` | 3 |
