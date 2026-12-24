# Plan: half a day of leave (issue-5)

**Goal:** a one-day request can be for the morning or the afternoon and counts as 0.5 days.

**Architecture:** a nullable `day_part` column; `checkRequest` owns the rules for form and API; `days` stays computed in `LeaveStore`.

**Tech:** TypeScript (NodeNext, imports end in `.js`), `node:sqlite`, vitest. Only `npm test`, `npm run build` and `npm ci` are run. CI also type-checks `test/`, so the test code below is written to type-check. Run `npm ci` first only if `node_modules` is missing.

**Spec:** `zforge-evidence/issue-5/spec.md`

## Acceptance criteria to tasks

| AC | Task |
|---|---|
| 1 API half day, 201, 0.5 | 2 |
| 2 labelled form field stores a half day | 3 |
| 3 no part / "Whole day" stays whole days | 2 (API), 3 (form) |
| 4 different days refused, API and form | 2 (API), 3 (form) |
| 5 unknown values refused; empty form value is whole day | 2 (API), 3 (form) |
| 6 weekend half day refused | 2 |
| 7 list page shows part and 0.5 | 4 |
| 8 old database upgrades | 1 (column), 2 (day counts and `dayPart` `null`) |
| 9 refused form keeps the part | 3 |
| README (spec "Documentation") | 5 |

## Task 1: migration

**Files:** create `db/migrations/002_day_part.sql`; modify `test/migrate.test.ts`. Do not edit `001_first.sql`. If `db/migrations/` already holds another `002_` file, take the next free number.

**1. Failing test.** In `test/migrate.test.ts` add `readFileSync` to the `node:fs` import:

```ts
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
```

and add inside `describe('openDatabase', ...)`:

```ts
  it('adds the part of the day to a filled database, and limits its values', () => {
    const before = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const file = join(tempFolder(), 'leave.db');
    const old = openDatabase(file, before);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toEqual(readdirSync(migrations).sort().slice(1));
    expect(db.prepare('SELECT day_part FROM leave_requests').all().map((row) => row.day_part)).toEqual([null]);
    expect(() => db.exec("UPDATE leave_requests SET day_part = 'evening'")).toThrow(/CHECK/);
    db.exec("UPDATE leave_requests SET day_part = 'morning'");
    db.exec("UPDATE leave_requests SET day_part = 'afternoon'");
    db.close();
  });
```

**2. Run** `npm test`. Expected: this test fails (`no such column: day_part`), the rest pass.

**3. Implement** `db/migrations/002_day_part.sql`:

```sql
-- NULL means whole days.
ALTER TABLE leave_requests ADD COLUMN day_part TEXT CHECK (day_part IN ('morning', 'afternoon'));
```

**4. Run** `npm test` (all pass), then `npm run build` (passes).

**5. Commit:** `feat: add the day_part column to leave requests`

## Task 2: rules, storage and API

**Files:** modify `src/leave/rules.ts`, `src/db/store.ts`, `test/rules.test.ts`, `test/store.test.ts`, `test/migrate.test.ts`, `test/app.test.ts`. `src/web/app.ts` needs no API change: `POST /api/requests` already passes the parsed body to `addRequest`.

**1. Failing tests.**

`test/rules.test.ts`: replace the first test with the following and add the others inside `describe('checkRequest', ...)`:

```ts
  it('returns the four fields and nothing else', () => {
    expect(checkRequest({ ...good, extra: 'x' })).toEqual({ ...good, dayPart: null });
  });

  const oneDay = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon', null])('accepts the part of the day %j on one day', (dayPart) => {
    expect(checkRequest({ ...oneDay, dayPart })).toEqual({ ...oneDay, dayPart });
  });

  it.each(['evening', '', 'Morning', 1, false])('refuses the part of the day %j', (dayPart) => {
    expect(() => checkRequest({ ...oneDay, dayPart })).toThrow('Part of the day must be morning or afternoon');
  });

  it.each([
    ['two working days', '2027-01-04', '2027-01-05'],
    ['Saturday to Sunday', '2027-01-09', '2027-01-10'],
    ['over 366 calendar days', '2028-01-01', '2029-01-01'],
  ])('refuses half a day over %s', (_name, startDate, endDate) => {
    expect(() => checkRequest({ personId: 1, startDate, endDate, dayPart: 'morning' })).toThrow(
      'Half a day needs the same first and last day',
    );
  });

  it.each(['2027-01-09', '2027-01-10'])('refuses half a day on the weekend day %s', (day) => {
    expect(() => checkRequest({ personId: 1, startDate: day, endDate: day, dayPart: 'morning' })).toThrow(
      'The period has no working day',
    );
  });

  it('reports the date order before the part of the day', () => {
    expect(() => checkRequest({ ...oneDay, endDate: '2027-01-01', dayPart: 'evening' })).toThrow(
      'End date must not be before the start date',
    );
  });
```

`test/store.test.ts`, inside `describe('LeaveStore', ...)`:

```ts
  it.each(['morning', 'afternoon'])('stores half a day in the %s as 0.5 days', (dayPart) => {
    const store = newStore();
    const added = store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04', dayPart });
    expect(added).toMatchObject({ dayPart, days: 0.5 });
    expect(store.listRequests()).toEqual([added]);
  });

  it('stores whole days with no part of the day', () => {
    const added = newStore().addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(added).toMatchObject({ dayPart: null, days: 5 });
  });
```

`test/migrate.test.ts`: add `import { LeaveStore } from '../src/db/store.js';` and, in the upgrade test of task 1, add before the first `db.exec("UPDATE ...` line's `expect` (right after the `day_part` expectation):

```ts
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ dayPart: null, days: 5 }]);
```

`test/app.test.ts`, inside `describe('API', ...)`:

```ts
  const oneDay = { personId: 4, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon'])('adds half a day in the %s', async (dayPart) => {
    const response = await postJson(JSON.stringify({ ...oneDay, dayPart }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ dayPart, days: 0.5 });
    expect(store.listRequests()).toMatchObject([{ dayPart, days: 0.5 }]);
  });

  it.each([{}, { dayPart: null }])('adds whole days with %j', async (part) => {
    const response = await postJson(JSON.stringify({ personId: 4, ...week, ...part }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ dayPart: null, days: 5 });
  });

  it.each([
    [{ ...oneDay, endDate: '2027-01-05', dayPart: 'morning' }, 'Half a day needs the same first and last day'],
    [{ ...oneDay, dayPart: 'evening' }, 'Part of the day must be morning or afternoon'],
    [{ ...oneDay, dayPart: '' }, 'Part of the day must be morning or afternoon'],
    [{ ...oneDay, startDate: '2027-01-09', endDate: '2027-01-09', dayPart: 'morning' }, 'The period has no working day'],
  ])('refuses %j and stores nothing', async (input, error) => {
    const response = await postJson(JSON.stringify(input));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(store.listRequests()).toEqual([]);
  });
```

**2. Run** `npm test`. Expected: the new and changed tests fail (no `dayPart` returned, half days count 1, invalid parts accepted); the weekend and date-order cases already pass.

**3. Implement.**

`src/leave/rules.ts`, above `checkRequest`:

```ts
export type DayPart = 'morning' | 'afternoon';

const isDayPart = (value: unknown): value is DayPart => value === 'morning' || value === 'afternoon';
```

Change the signature and the destructuring:

```ts
export function checkRequest(input: unknown): {
  personId: number;
  startDate: string;
  endDate: string;
  dayPart: DayPart | null;
} {
```

```ts
  const { personId, startDate, endDate, dayPart = null } = input as Record<string, unknown>;
```

After the end-before-start check and before the `calendarDays` line:

```ts
  if (dayPart !== null && !isDayPart(dayPart)) {
    throw new ValidationError('Part of the day must be morning or afternoon');
  }
  if (dayPart !== null && startDate !== endDate) {
    throw new ValidationError('Half a day needs the same first and last day');
  }
```

and end with `return { personId, startDate, endDate, dayPart };`.

`src/db/store.ts`:

- import: `import { checkRequest, ValidationError, type DayPart } from '../leave/rules.js';`
- `LeaveRequest`: add `dayPart: DayPart | null;` after `endDate`, and above `days: number;` the comment `/** 0.5 for half a day, otherwise the Monday to Friday count. */`
- `SELECT_REQUESTS`: `SELECT r.id, r.person_id, p.name, r.start_date, r.end_date, r.day_part, r.status, r.created_at`
- in `toRequest`, after `endDate`: `const dayPart = row.day_part as DayPart | null;`, and in the returned object add `dayPart,` after `endDate,` and use `days: dayPart === null ? countLeaveDays(startDate, endDate) : 0.5,`
- in `addRequest`:

```ts
    const { personId, startDate, endDate, dayPart } = checkRequest(input);
    if (!this.getPerson(personId)) throw new ValidationError(`No person has the id ${personId}`);
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date, day_part) VALUES (?, ?, ?, ?)')
      .run(personId, startDate, endDate, dayPart);
```

**4. Run** `npm test` (all pass), then `npm run build` (passes).

**5. Commit:** `feat: accept half-day requests and count them as 0.5`

## Task 3: the form

**Files:** modify `src/web/views.ts` (`newRequestPage`), `src/web/app.ts` (`POST /requests`), `test/app.test.ts`.

**1. Failing tests.** In `test/app.test.ts`, in `'shows a form with a label on every field'` change the list to `['person', 'startDate', 'endDate', 'dayPart']`. Add inside `describe('pages', ...)`:

```ts
  const monday = { startDate: '2027-01-04', endDate: '2027-01-04' };

  it('offers the whole day first and by default', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<label for="dayPart">Part of the day</label>');
    expect(html).toContain(
      '<option value="" selected>Whole day</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option>',
    );
  });

  it.each(['morning', 'afternoon'])('saves half a day in the %s from the form', async (dayPart) => {
    const response = await postForm('/requests', { ...monday, dayPart });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ dayPart, days: 0.5 }]);
  });

  it('saves whole days when "Whole day" is chosen', async () => {
    const response = await postForm('/requests', { ...week, dayPart: '' });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ dayPart: null, days: 5 }]);
  });

  it('refuses half a day over two days and keeps the choice', async () => {
    const response = await postForm('/requests', { ...monday, endDate: '2027-01-05', dayPart: 'afternoon' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Half a day needs the same first and last day');
    expect(html).toContain('<option value="afternoon" selected>');
    expect(html).toContain('value="2027-01-04"');
    expect(html).toContain('value="2027-01-05"');
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses an unknown part of the day from the form', async () => {
    const response = await postForm('/requests', { ...monday, dayPart: '"><script>' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Part of the day must be morning or afternoon');
    expect(html).not.toContain('<script>');
    expect(store.listRequests()).toEqual([]);
  });
```

**2. Run** `npm test`. Expected: the label test and the new form tests fail, except "saves whole days", which already passes.

**3. Implement.**

`src/web/views.ts`, above `newRequestPage`:

```ts
const DAY_PART_CHOICES = [
  ['', 'Whole day'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
] as const;
```

Change the `form` parameter of `newRequestPage`:

```ts
  form: { startDate: string; endDate: string; dayPart: string; error?: string } = {
    startDate: '',
    endDate: '',
    dayPart: '',
  },
```

Before `const body` add:

```ts
  const dayParts = DAY_PART_CHOICES.map(([value, label]) => {
    const selected = value === form.dayPart ? ' selected' : '';
    return `<option value="${value}"${selected}>${label}</option>`;
  }).join('');
```

In the template, between the last-day `div` and the button:

```html
<div class="field">
<label for="dayPart">Part of the day</label>
<select id="dayPart" name="dayPart">${dayParts}</select>
</div>
```

`src/web/app.ts`, `case 'POST /requests'`: after `endDate` add `const dayPart = form.get('dayPart') ?? '';` and change the call and the refill:

```ts
        // The empty choice is "Whole day".
        store.addRequest({ personId, startDate, endDate, dayPart: dayPart || undefined });
```

```ts
        const filled = { startDate, endDate, dayPart, error: error.message };
```

**4. Run** `npm test` (all pass), then `npm run build` (passes).

**5. Commit:** `feat: choose the part of the day on the request form`

## Task 4: the list page

**Files:** modify `src/web/views.ts` (`requestListPage`), `test/app.test.ts`.

**1. Failing test,** inside `describe('pages', ...)`:

```ts
  it.each(['morning', 'afternoon'])('lists half a day in the %s with its date once and 0.5 days', async (dayPart) => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04', dayPart });
    const html = await (await request('/')).text();
    expect(html).toContain(`<td><span class="date">2027-01-04</span>, ${dayPart}</td>`);
    expect(html).toContain('<td>0.5</td>');
  });

  it('lists whole days from the first to the last date', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain('<td><span class="date">2027-01-04</span> to <span class="date">2027-01-08</span></td>');
  });
```

**2. Run** `npm test`. Expected: the two half-day cases fail (they show "date to date"); the whole-day test passes.

**3. Implement** in `src/web/views.ts`, above `requestListPage`:

```ts
const date = (value: string) => `<span class="date">${escapeHtml(value)}</span>`;

function period(request: LeaveRequest): string {
  if (request.dayPart !== null) return `${date(request.startDate)}, ${escapeHtml(request.dayPart)}`;
  return `${date(request.startDate)} to ${date(request.endDate)}`;
}
```

and replace the dates cell in the row template with `<td>${period(request)}</td>`.

**4. Run** `npm test` (all pass), then `npm run build` (passes).

**5. Commit:** `feat: show half-day requests on the list page`

## Task 5: README

**Files:** modify `README.md`. Documentation only, so there is no failing test.

**1. Implement.** In "Pages and API", replace the `POST /api/requests` row with:

```markdown
| `POST /api/requests` | add one: `{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08"}`, optionally with `dayPart` |
```

and after the paragraph that starts "A request counts Monday to Friday" add:

```markdown
A request for one day can be for half of it: `dayPart` is `morning` or `afternoon` (on the form, "Part of the day"), and the request counts 0.5 days. The first and last day must be the same. Without `dayPart`, or with `null`, a request is for whole days. Every request the API returns carries `dayPart`.
```

In "Add a migration", change the example `002_add_reason.sql` to `003_add_reason.sql`.

**2. Run** `npm test` (all pass), then `npm run build` (passes).

**3. Commit:** `docs: describe half-day requests`

## Before merge

If another change has merged a `002_` migration first, rename `002_day_part.sql` to the next free number (two files with one number stop the server from starting). The tests do not name the new file. Rollback is as in the spec's "Risks and rollback": keep the migration file when reverting code.
