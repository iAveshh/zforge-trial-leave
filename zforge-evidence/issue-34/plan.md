# Plan: add the type of leave (issue-34)

Spec: `zforge-evidence/issue-34/spec.md`. Tier: medium.

The only project commands used are `npm test`, `npm run build` and `npm ci`. Run `npm ci` once first if `node_modules/` is missing. Each task ends with `npm test` and `npm run build` passing, then a commit. There is no type check of the tests in a run, so the build (which checks `src/`) is the type check.

## Task 1: the type rule

Files: `src/leave/rules.ts`, `test/rules.test.ts`. Criteria 3, 4, 11.

1. Failing tests. In `test/rules.test.ts`, replace the test `returns the three fields and nothing else` with:

```ts
  it('returns the four fields and nothing else, with holiday when there is no type', () => {
    expect(checkRequest({ ...good, extra: 'x' })).toEqual({ ...good, type: 'holiday' });
  });

  it.each(['holiday', 'sick', 'other'])('accepts the type %s', (type) => {
    expect(checkRequest({ ...good, type })).toEqual({ ...good, type });
  });

  it.each([null, '', 'Sick', ' sick', 'sick ', 'vacation', 7, ['sick']])('refuses the type %j', (type) => {
    expect(() => checkRequest({ ...good, type })).toThrow(new ValidationError('Type must be holiday, sick or other'));
  });

  it.each([
    [{ endDate: '2027-02-30' }, 'End date must be a real date as YYYY-MM-DD'],
    [{ startDate: '2027-01-09', endDate: '2027-01-10' }, 'The period has no working day'],
  ])('reports the dates %j before a bad type', (dates, message) => {
    expect(() => checkRequest({ ...good, ...dates, type: 'x' })).toThrow(message);
  });
```

2. Run `npm test`. Expected: fails in `test/rules.test.ts` (no `type` returned, bad types not refused).
3. Implement in `src/leave/rules.ts`. After `MAX_CALENDAR_DAYS`:

```ts
export const LEAVE_TYPES = ['holiday', 'sick', 'other'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const isLeaveType = (value: unknown): value is LeaveType => (LEAVE_TYPES as readonly unknown[]).includes(value);
```

Change the signature and the field read:

```ts
export function checkRequest(input: unknown): { personId: number; startDate: string; endDate: string; type: LeaveType } {
  ...
  const { personId, startDate, endDate, type = 'holiday' } = input as Record<string, unknown>;
```

The default applies only to a missing (`undefined`) value, so `null` is refused. After the working day check, replace the return with:

```ts
  if (!isLeaveType(type)) {
    throw new ValidationError('Type must be holiday, sick or other');
  }
  return { personId, startDate, endDate, type };
```

4. Run `npm test`, then `npm run build`. Expected: both pass.
5. Commit: `Check the type of a leave request (issue-34)`

## Task 2: store the type and return it from the API

Files: `db/migrations/002_add_leave_type.sql` (new), `src/db/store.ts`, `test/migrate.test.ts`, `test/store.test.ts`, `test/app.test.ts`. Criteria 1, 2, 3, 4, 11.

Before writing the file, check that `db/migrations/` holds no other file numbered `002`. If it does, use the next free number here and in the tests and docs below. `001_first.sql` is not edited.

1. Failing tests.

`test/migrate.test.ts`: add `readFileSync` to the `node:fs` import, and at the end of `describe('openDatabase', ...)`:

```ts
  it('gives the requests of the previous version the type holiday and changes nothing else', () => {
    const db = new DatabaseSync(':memory:');
    const first = readFileSync(join(migrations, '001_first.sql'), 'utf8');
    migrate(db, tempFolder({ '001_first.sql': first }));
    db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (2, '2027-01-04', '2027-01-08')");
    const before = db.prepare('SELECT * FROM leave_requests').all();

    expect(migrate(db, migrations)).toContain('002_add_leave_type.sql');
    expect(db.prepare('SELECT * FROM leave_requests').all()).toEqual([{ ...before[0], type: 'holiday' }]);
    expect(() => db.exec("UPDATE leave_requests SET type = 'vacation'")).toThrow(/CHECK/);
  });
```

`test/store.test.ts`, inside `describe('LeaveStore', ...)`:

```ts
  it('stores the type, holiday when none is given', () => {
    const store = newStore();
    const week = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };
    expect(store.addRequest({ ...week, type: 'sick' }).type).toBe('sick');
    expect(store.addRequest(week).type).toBe('holiday');
    expect(store.listRequests().map((r) => r.type)).toEqual(['sick', 'holiday']);
  });
```

`test/app.test.ts`, inside `describe('API', ...)`:

```ts
  it.each(['holiday', 'sick', 'other'])('adds and returns the type %s', async (type) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, type }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ type });
    expect(await (await request('/api/requests')).json()).toMatchObject([{ type }]);
  });

  it('adds a request without a type as holiday', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ type: 'holiday' });
  });

  it.each([null, '', 'Sick', 7])('refuses the type %j and stores nothing', async (type) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, type }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Type must be holiday, sick or other' });
    expect(store.listRequests()).toEqual([]);
  });

  it.each([
    [{ personId: 1, endDate: 'x' }, 'End date must be a real date as YYYY-MM-DD'],
    [{ personId: 99 }, 'Type must be holiday, sick or other'],
  ])('reports one error for a bad type with %j', async (wrong, error) => {
    const response = await postJson(JSON.stringify({ ...week, type: 'x', ...wrong }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
  });
```

2. Run `npm test`. Expected: the new migrate, store and "adds and returns" / "without a type" tests fail (no migration, no `type` field). The refusal tests already pass from task 1.
3. Implement. New file `db/migrations/002_add_leave_type.sql`:

```sql
ALTER TABLE leave_requests
  ADD COLUMN type TEXT NOT NULL DEFAULT 'holiday' CHECK (type IN ('holiday', 'sick', 'other'));
```

In `src/db/store.ts`:
- import `type LeaveType` with `checkRequest, ValidationError` from `../leave/rules.js`;
- add `type: LeaveType;` to `LeaveRequest` after `endDate`;
- `SELECT r.id, r.person_id, p.name, r.start_date, r.end_date, r.type, r.status, r.created_at`;
- in `toRequest`, after `endDate,`: `type: row.type as LeaveType,`;
- in `addRequest`:

```ts
    const { personId, startDate, endDate, type } = checkRequest(input);
    ...
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date, type) VALUES (?, ?, ?, ?)')
      .run(personId, startDate, endDate, type);
```

`src/web/app.ts` needs no change for the API: it passes the JSON object to `addRequest`.

4. Run `npm test`, then `npm run build`. Expected: both pass.
5. Commit: `Store the type of leave and return it from the API (issue-34)`

## Task 3: the form field

Files: `src/web/views.ts`, `src/web/app.ts`, `test/app.test.ts`. Criteria 5, 6, 7, 8.

1. Failing tests in `test/app.test.ts`, inside `describe('pages', ...)`. In `shows a form with a label on every field`, change the id list to `['person', 'startDate', 'endDate', 'type']`. Add:

```ts
  it('offers the three types with holiday chosen', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<select id="type" name="type">');
    expect(html).toContain(
      '<option value="holiday" selected>holiday</option><option value="sick">sick</option><option value="other">other</option>',
    );
  });

  it.each([
    [{ type: 'sick' }, 'sick'],
    [{}, 'holiday'],
  ])('stores the form sent with %j as %s', async (fields, type) => {
    expect((await postForm('/requests', { ...week, ...fields })).status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ type }]);
  });

  it.each(['', 'Sick', 'vacation'])('refuses the form type %j and keeps the dates', async (type) => {
    const response = await postForm('/requests', { ...week, type });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Type must be holiday, sick or other');
    expect(html).toContain('value="2027-01-04"');
    expect(html).toContain('value="2027-01-08"');
    expect(html).toContain('<option value="holiday" selected>');
    expect(store.listRequests()).toEqual([]);
  });

  it('keeps the chosen type after another error', async () => {
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04', type: 'other' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('<option value="other" selected>');
  });
```

2. Run `npm test`. Expected: the new form tests fail (no `type` select; the form type is ignored), except the case without a `type` field, which already passes through the column default.
3. Implement. In `src/web/views.ts` add `import { isLeaveType, LEAVE_TYPES } from '../leave/rules.js';`. Change the `form` parameter of `newRequestPage` to:

```ts
  form: { startDate: string; endDate: string; type?: string; error?: string } = { startDate: '', endDate: '' },
```

Before `const body`:

```ts
  const chosen = isLeaveType(form.type) ? form.type : 'holiday';
  const types = LEAVE_TYPES.map(
    (type) => `<option value="${type}"${type === chosen ? ' selected' : ''}>${type}</option>`,
  ).join('');
```

Between the last day field and the button:

```html
<div class="field">
<label for="type">Type</label>
<select id="type" name="type">${types}</select>
</div>
```

In `src/web/app.ts`, `case 'POST /requests'`: a missing field must reach the rules as `undefined`, not `null` or `''`:

```ts
      const type = form.get('type') ?? undefined;
      try {
        store.addRequest({ personId, startDate, endDate, type });
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        const filled = { startDate, endDate, type, error: error.message };
```

4. Run `npm test`, then `npm run build`. Expected: both pass.
5. Commit: `Choose the type of leave on the form (issue-34)`

## Task 4: the Type column

Files: `src/web/views.ts`, `src/web/html.ts`, `test/app.test.ts`. Criteria 9, 12.

1. Failing test in `test/app.test.ts`, inside `describe('pages', ...)`:

```ts
  it('shows the type of each request in a column that fits a narrow screen', async () => {
    store.addRequest({ personId: 2, ...week, type: 'sick' });
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Name</th><th>Type</th><th>Dates</th>');
    expect(html).toContain('<td>Ben Okafor</td>\n<td>sick</td>');
    expect(html).toContain('@media (max-width: 30rem) { table { font-size: 0.875rem; } }');
  });
```

2. Run `npm test`. Expected: this test fails (no `Type` column).
3. Implement. In `requestListPage` (`src/web/views.ts`) add `<td>${escapeHtml(request.type)}</td>` on its own line after the name cell, and `<th>Type</th>` between `<th>Name</th>` and `<th>Dates</th>`. In `STYLES` (`src/web/html.ts`), after the `.date` rule, add:

```css
  @media (max-width: 30rem) { table { font-size: 0.875rem; } }
```

Why: at 375 px the content is 351 px wide, and five columns at 16 px can exceed it by a few pixels with a wide system font (estimate). The smaller table text leaves room. Keep `.date { white-space: nowrap; }` and `td:first-child { overflow-wrap: anywhere; }`, so names can wrap. Where a browser is available, check `/` at 375 px for no horizontal scrolling; otherwise judge from the CSS and markup.

4. Run `npm test`, then `npm run build`. Expected: both pass.
5. Commit: `Show the type of leave on the list (issue-34)`

## Task 5: documentation

Files: `docs/api.md`, `README.md`, `test/docs.test.ts` (new). Criterion 10.

1. Failing test, new file `test/docs.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('documentation of the leave type', () => {
  it('describes the request field, the response field and the error in docs/api.md', () => {
    const api = read('docs/api.md');
    expect(api).toContain('| `type` | string | `holiday`, `sick` or `other` |');
    expect(api).toContain('| `type` | string | no |');
    const error = api.indexOf('| 400 | `Type must be holiday, sick or other` |');
    expect(error).toBeGreaterThan(api.indexOf('| 400 | `The period has no working day` |'));
    expect(error).toBeLessThan(api.indexOf('| 400 | `No person has the id <personId>` |'));
  });

  it('mentions the optional type in the README', () => {
    const readme = read('README.md');
    expect(readme).toContain('optional `type`');
    expect(readme).toContain('003_add_reason.sql');
  });
});
```

2. Run `npm test`. Expected: both new tests fail.
3. Implement in `docs/api.md`:
- request object table, after `endDate`: ``| `type` | string | `holiday`, `sick` or `other` |``
- both "Response fields" lists (`GET` and `POST /api/requests`): add `` `type` `` after `` `endDate` ``;
- `POST` request fields table, after `endDate`: ``| `type` | string | no | `holiday`, `sick` or `other`, written exactly so; `holiday` when the field is absent |``
- errors table, between `The period has no working day` and `No person has the id <personId>`: ``| 400 | `Type must be holiday, sick or other` | `type` is present and is not one of those three strings; `null` and an empty string count |``
- `GET` example: add `"type": "holiday",` after `"endDate"`;
- `POST` example: add `"type": "holiday"` to the body of the `curl` command and `"type": "holiday",` after `"endDate"` in the answer.

In `README.md`:
- the `POST /api/requests` row becomes: ``| `POST /api/requests` | add one: `{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08"}`, with an optional `type`: `holiday` (the default), `sick` or `other` |``
- under "Add a migration", `002_add_reason.sql` becomes `003_add_reason.sql`.

4. Run `npm test`, then `npm run build`. Expected: both pass.
5. Commit: `Document the type of leave (issue-34)`

## Criteria to tasks

| Criterion | Tasks |
|---|---|
| 1 | 2 |
| 2 | 2 |
| 3 | 1, 2 |
| 4 | 1, 2 |
| 5, 6, 7, 8 | 3 |
| 9 | 4 |
| 10 | 5 |
| 11 | 1, 2 |
| 12 | 4 |

## Rollback

Revert the code but keep `db/migrations/002_add_leave_type.sql`: the server does not start when an applied migration file is missing, and the old code works with the extra column.
