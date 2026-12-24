# Implementation plan: optional note on a request (issue-11, #11)

Spec: `zforge-evidence/issue-11/spec.md`. Tier: medium.

**Goal.** A request can carry an optional note of at most 200 code points, stored, returned by the API and shown as text on the list page.

**How.** One check in `src/leave/rules.ts` serves the form and the API. A new migration adds a nullable column. The store reads and writes it. The views escape it.

**Commands.** Only `npm test` and `npm run build` (run `npm ci` first if `node_modules` is missing). `npm run build` type-checks `src/` only; `npm test` runs the tests. Every task ends with both passing.

**Order.** Tasks 1 to 4, in order. Each leaves the tree green.

**Coverage of acceptance criteria.** AC1: 3. AC2: 1, 2, 3. AC3: 3. AC4: 2. AC5: 2. AC6: 1, 2. AC7: 2. AC8: 4. AC9: 3, 4. AC10: 2. AC11: 1, 2, 3.

**Migration number.** `002_add_note.sql` assumes no other `002_` file is in `db/migrations/`. If one is there at build time, use the next free number and use that name in the tests.

---

## Task 1: the note rule

Files: `src/leave/rules.ts`, `test/rules.test.ts`.

**Failing test first.** In `test/rules.test.ts`, replace the test `returns the three fields and nothing else` with:

```ts
  it('returns the four fields and nothing else', () => {
    expect(checkRequest({ ...good, note: 'Moving house', extra: 'x' })).toEqual({ ...good, note: 'Moving house' });
  });
```

and add inside the same `describe`:

```ts
  it.each([
    ['absent', undefined, null],
    ['null', null, null],
    ['empty', '', null],
    ['only white space', '  \t\n ', null],
    ['surrounded by white space', '  Moving house \n', 'Moving house'],
    ['200 characters', 'a'.repeat(200), 'a'.repeat(200)],
    ['200 emoji', '😀'.repeat(200), '😀'.repeat(200)],
    ['200 characters after trimming', ` ${'a'.repeat(200)} `, 'a'.repeat(200)],
  ])('takes a note that is %s', (_name, note, stored) => {
    expect(checkRequest({ ...good, note }).note).toBe(stored);
  });

  it.each([
    ['a number', 7, 'Note must be text'],
    ['a boolean', false, 'Note must be text'],
    ['an array', ['a'], 'Note must be text'],
    ['an object', {}, 'Note must be text'],
    ['201 characters', 'a'.repeat(201), 'Note can be at most 200 characters'],
    ['201 emoji', '😀'.repeat(201), 'Note can be at most 200 characters'],
    ['two lines', 'a\nb', 'Note must be a single line without control characters'],
    ['a tab inside', 'a\tb', 'Note must be a single line without control characters'],
    ['a NUL', 'a\u0000b', 'Note must be a single line without control characters'],
    ['a C1 control character', 'a\u0085b', 'Note must be a single line without control characters'],
  ])('refuses a note that is %s', (_name, note, message) => {
    expect(() => checkRequest({ ...good, note })).toThrow(new ValidationError(message));
  });
```

**Run** `npm test`. Expected: fails; the new `rules.test.ts` cases fail because `checkRequest` returns no `note` and refuses none.

**Implement** in `src/leave/rules.ts`. Below `MAX_CALENDAR_DAYS`:

```ts
const MAX_NOTE_LENGTH = 200;
```

Below the `ValidationError` class:

```ts
/** The note as it is stored: trimmed, or null when there is none. */
function checkNote(note: unknown): string | null {
  if (note === undefined || note === null) return null;
  if (typeof note !== 'string') throw new ValidationError('Note must be text');
  const trimmed = note.trim();
  if (trimmed === '') return null;
  if (/\p{Cc}/u.test(trimmed)) {
    throw new ValidationError('Note must be a single line without control characters');
  }
  // Spreading counts code points, so an emoji such as 😀 is one character.
  if ([...trimmed].length > MAX_NOTE_LENGTH) {
    throw new ValidationError(`Note can be at most ${MAX_NOTE_LENGTH} characters`);
  }
  return trimmed;
}
```

Change `checkRequest` to:

```ts
export function checkRequest(input: unknown): {
  personId: number;
  startDate: string;
  endDate: string;
  note: string | null;
} {
```

take `note` in the destructuring (`const { personId, startDate, endDate, note } = ...`) and end with:

```ts
  return { personId, startDate, endDate, note: checkNote(note) };
```

**Run** `npm test`: passes. **Run** `npm run build`: passes.

**Commit:** `Check the optional note of a request (issue-11)`

---

## Task 2: column, store and API

Files: `db/migrations/002_add_note.sql` (new), `src/db/store.ts`, `test/store.test.ts`, `test/migrate.test.ts`, `test/app.test.ts`. `001_first.sql` is not edited; `src/web/app.ts` needs no change for the API.

**Failing tests first.**

`test/store.test.ts`, inside `describe('LeaveStore')`:

```ts
  it('stores a note, or null without one', () => {
    const store = newStore();
    const dates = { startDate: '2027-01-04', endDate: '2027-01-08' };
    const withNote = store.addRequest({ personId: 1, ...dates, note: '  Moving house  ' });
    const without = store.addRequest({ personId: 2, ...dates });
    expect(withNote.note).toBe('Moving house');
    expect(without.note).toBeNull();
    expect(store.listRequests()).toEqual([withNote, without]);
  });
```

`test/migrate.test.ts`: add `readFileSync` to the `node:fs` import, add `import { LeaveStore } from '../src/db/store.js';`, and inside `describe('openDatabase')`:

```ts
  it('keeps requests from before the note column and gives them a null note', () => {
    const file = join(tempFolder(), 'leave.db');
    const before = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const old = openDatabase(file, before);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toContain('002_add_note.sql');
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ personId: 1, startDate: '2027-01-04', note: null }]);
    db.close();
  });
```

`test/app.test.ts`, inside `describe('API')`:

```ts
  it.each([
    ['no note', undefined, null],
    ['a null note', null, null],
    ['an empty note', '', null],
    ['a blank note', '   ', null],
    ['a note with spaces around it', '  Moving house  ', 'Moving house'],
    ['a note of 200 emoji', '😀'.repeat(200), '😀'.repeat(200)],
    ['a note holding HTML', '<b>&</b>', '<b>&</b>'],
  ])('adds and lists %s', async (_name, note, stored) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, note }));
    expect(response.status).toBe(201);
    expect(await response.json()).toHaveProperty('note', stored);
    expect(await (await request('/api/requests')).json()).toMatchObject([{ note: stored }]);
  });

  it.each([
    ['a' .repeat(201), 'Note can be at most 200 characters'],
    [7, 'Note must be text'],
    ['a\nb', 'Note must be a single line without control characters'],
    ['a\u0000b', 'Note must be a single line without control characters'],
  ])('refuses the note %j and saves nothing', async (note, error) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, note }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(store.listRequests()).toEqual([]);
  });
```

**Run** `npm test`. Expected: fails; the store test, the migration test and the `adds and lists` cases fail (no `note` is returned, no `002_add_note.sql`). The refusal cases already pass through task 1.

**Implement.**

`db/migrations/002_add_note.sql`:

```sql
ALTER TABLE leave_requests ADD COLUMN note TEXT;
```

`src/db/store.ts`:

- In `LeaveRequest`, after `endDate: string;` add `note: string | null;`.
- Select: `SELECT r.id, r.person_id, p.name, r.start_date, r.end_date, r.note, r.status, r.created_at`.
- In `toRequest`, after `endDate,` add `note: row.note === null ? null : String(row.note),`.
- In `addRequest`:

```ts
    const { personId, startDate, endDate, note } = checkRequest(input);
    if (!this.getPerson(personId)) throw new ValidationError(`No person has the id ${personId}`);
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date, note) VALUES (?, ?, ?, ?)')
      .run(personId, startDate, endDate, note);
```

**Run** `npm test`: passes. **Run** `npm run build`: passes.

**Commit:** `Store the note and return it from the API (issue-11)`

---

## Task 3: the form

Files: `src/web/views.ts`, `src/web/app.ts`, `test/app.test.ts`.

**Failing tests first.** In `test/app.test.ts`, in the test `shows a form with a label on every field`, change the list to `['person', 'startDate', 'endDate', 'note']`. Then add inside `describe('pages')`:

```ts
  it('has an optional single-line note field without maxlength', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<label for="note">Note (optional, at most 200 characters)</label>');
    expect(html).toContain('<input type="text" id="note" name="note" value="">');
    expect(html).not.toContain('maxlength');
  });

  it.each([
    ['', null],
    ['  Moving house  ', 'Moving house'],
    ['😀'.repeat(200), '😀'.repeat(200)],
  ])('saves the note %j from the form', async (note, stored) => {
    const response = await postForm('/requests', { ...week, note });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ note: stored }]);
  });

  it.each([
    ['a'.repeat(201), 'Note can be at most 200 characters'],
    ['a\u0000b', 'Note must be a single line without control characters'],
  ])('refuses the note %j and keeps what was typed', async (note, error) => {
    const response = await postForm('/requests', { ...week, note });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(error);
    for (const value of [week.startDate, week.endDate, note]) expect(html).toContain(`value="${value}"`);
    expect(store.listRequests()).toEqual([]);
  });

  it('keeps the note, escaped, when the dates are refused', async () => {
    const note = '"><script>alert(1)</script>';
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04', note });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('value="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"');
  });
```

**Run** `npm test`. Expected: fails; there is no `note` field, the form drops the note and a too long one is saved with 303.

**Implement.**

`src/web/views.ts`, signature of `newRequestPage`:

```ts
  form: { startDate: string; endDate: string; note: string; error?: string } = { startDate: '', endDate: '', note: '' },
```

and between the `endDate` field and the button:

```html
<div class="field">
<label for="note">Note (optional, at most 200 characters)</label>
<input type="text" id="note" name="note" value="${escapeHtml(form.note)}">
</div>
```

`src/web/app.ts`, in `case 'POST /requests'`:

```ts
      const note = form.get('note') ?? '';
      try {
        store.addRequest({ personId, startDate, endDate, note });
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        const filled = { startDate, endDate, note, error: error.message };
```

**Run** `npm test`: passes. **Run** `npm run build`: passes.

**Commit:** `Add the note field to the new-request form (issue-11)`

---

## Task 4: list page and README

Files: `src/web/views.ts`, `src/web/html.ts`, `test/app.test.ts`, `README.md`.

**Failing test first.** In `test/app.test.ts`, inside `describe('pages')`:

```ts
  const datesCell = '<td><span class="date">2027-01-04</span> to <span class="date">2027-01-08</span>';

  it('shows a note under the dates, and nothing extra without one', async () => {
    store.addRequest({ personId: 1, ...week, note: 'Moving house' });
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain(`${datesCell}<div class="note">Moving house</div></td>`);
    expect(html).toContain(`${datesCell}</td>`);
    expect(html.match(/class="note"/g)).toHaveLength(1);
    expect(html).toMatch(/\.note \{[^}]*overflow-wrap: anywhere/);
  });

  it('shows a note holding HTML as text', async () => {
    store.addRequest({ personId: 1, ...week, note: '<script>alert(1)</script>' });
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<div class="note">&lt;script&gt;alert(1)&lt;/script&gt;</div>');
  });
```

**Run** `npm test`. Expected: fails; the list shows no note.

**Implement.**

`src/web/views.ts`, in `requestListPage`, make the `map` callback:

```ts
    .map((request) => {
      const note = request.note === null ? '' : `<div class="note">${escapeHtml(request.note)}</div>`;
      return `<tr>
<td>${escapeHtml(request.personName)}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span>${note}</td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`;
    })
```

`src/web/html.ts`, in `STYLES`, after the `td:first-child` line:

```css
  .note { overflow-wrap: anywhere; }
```

`README.md`:

- Replace the `POST /api/requests` row with:
  ``| `POST /api/requests` | add one: `{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08", "note": "Moving house"}`; `note` is optional, one line of at most 200 characters |``
- Under "Add a migration", change the example `002_add_reason.sql` to `003_add_reason.sql`.

**Run** `npm test`: passes. **Run** `npm run build`: passes.

**Commit:** `Show the note on the list page and document it (issue-11)`
