# Plan: refuse leave that starts more than two years ahead (issue-18)

Spec: `zforge-evidence/issue-18/spec.md`. Tier: medium.

**Goal:** `checkRequest` refuses a start date more than 730 days after today's UTC date, so the form and the API do too.

**Architecture:** the rule lives in `src/leave/rules.ts` and takes the current time as an argument. `LeaveStore` owns an injectable clock and reads it for each request. Routes, views, `src/server.ts`, the database and dependencies do not change.

**Commands (the only ones used):** `npm ci` (only if `node_modules/` is missing), `npm test`, `npm run build`.

**Dates used by the tests:** the fixed today is 2027-01-04. 730 days later is 2029-01-03 (a Wednesday) and 731 days later is 2029-01-04 (a Thursday); 2028 is a leap year. The existing 2028 cases stay inside the limit.

## Task 1: limit how far ahead a request can start

One task, because the new `checkRequest` argument and its only caller must change together for the tree to stay green.

**Files:**
- Test: `test/rules.test.ts`, `test/store.test.ts`, `test/app.test.ts`
- Modify: `src/leave/rules.ts`, `src/db/store.ts`

### Step 1: write the failing tests

`test/rules.test.ts`: add below the `good` constant:

```ts
const today = new Date('2027-01-04T12:00:00Z');
```

In the existing tests pass it to every call:

```ts
expect(checkRequest({ ...good, extra: 'x' }, today)).toEqual(good);
expect(() => checkRequest({ ...good, startDate: '2028-01-01', endDate: '2028-12-31' }, today)).not.toThrow();
expect(() => checkRequest(input, today)).toThrow(ValidationError);
```

Add at the end of the `describe('checkRequest', ...)` block:

```ts
  const limitMessage = 'Start date must be no later than 2029-01-03 (730 days after today)';
  const lastStart = { ...good, startDate: '2029-01-03', endDate: '2029-01-03' };
  const tooLate = { ...good, startDate: '2029-01-04', endDate: '2029-01-04' };

  it.each(['2027-01-04T00:00:00Z', '2027-01-04T23:59:59Z'])(
    'accepts a start 730 days ahead and refuses 731 at %s',
    (time) => {
      const now = new Date(time);
      expect(checkRequest(lastStart, now)).toEqual(lastStart);
      expect(() => checkRequest(tooLate, now)).toThrow(ValidationError);
      expect(() => checkRequest(tooLate, now)).toThrow(limitMessage);
    },
  );

  it('reports a mistyped start year as too late, not as an end before the start', () => {
    expect(() => checkRequest({ ...good, startDate: '2207-01-04' }, today)).toThrow(limitMessage);
  });

  it('limits the start date only', () => {
    expect(() => checkRequest({ ...lastStart, endDate: '2029-01-05' }, today)).not.toThrow();
  });
```

`test/store.test.ts`: replace the `newStore` line with:

```ts
const today = () => new Date('2027-01-04T12:00:00Z');
const newStore = () => new LeaveStore(openDatabase(':memory:', migrations).db, today);
```

Add at the end of the `describe('LeaveStore', ...)` block:

```ts
  it('reads its clock for each request', () => {
    let now = new Date('2027-01-04T23:59:59Z');
    const store = new LeaveStore(openDatabase(':memory:', migrations).db, () => now);
    const request = { personId: 1, startDate: '2029-01-04', endDate: '2029-01-04' };
    expect(() => store.addRequest(request)).toThrow('730 days after today');
    expect(store.listRequests()).toEqual([]);
    now = new Date('2027-01-05T00:00:00Z');
    expect(store.addRequest(request)).toMatchObject(request);
  });
```

`test/app.test.ts`: in `beforeEach` replace `store = new LeaveStore(db);` with:

```ts
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
```

Add below the `week` constant:

```ts
const tooLate = { startDate: '2029-01-04', endDate: '2029-01-05' };
const tooLateMessage = 'Start date must be no later than 2029-01-03 (730 days after today)';
```

Add in `describe('pages', ...)`, after the test `shows a form error and keeps the typed dates`:

```ts
  it('refuses a start too far ahead in the form and keeps the typed dates', async () => {
    const response = await postForm('/requests', tooLate);
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(tooLateMessage);
    expect(html).toContain('value="2029-01-04"');
    expect(html).toContain('value="2029-01-05"');
    expect(store.listRequests()).toEqual([]);
  });
```

Add at the end of `describe('API', ...)`:

```ts
  it('refuses a start too far ahead', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...tooLate }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: tooLateMessage });
    expect(store.listRequests()).toEqual([]);
  });
```

### Step 2: run the tests and see them fail

Run: `npm test`

Expected: FAIL. The new "730 days ahead" (both times of day), "mistyped start year", "reads its clock", form and API tests fail because nothing limits the start date. "limits the start date only" and all existing tests pass.

### Step 3: implement

`src/leave/rules.ts`: replace the line `const MAX_CALENDAR_DAYS = 366;` with:

```ts
const MAX_CALENDAR_DAYS = 366;
const MAX_DAYS_AHEAD = 730;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
```

Replace the signature of `checkRequest` with:

```ts
export function checkRequest(input: unknown, today: Date): { personId: number; startDate: string; endDate: string } {
```

Insert between the end-date real-date check and the `if (endDate < startDate)` check:

```ts
  const todayDate = today.toISOString().slice(0, 10);
  const latestStart = new Date(Date.parse(todayDate) + MAX_DAYS_AHEAD * MS_PER_DAY).toISOString().slice(0, 10);
  if (startDate > latestStart) {
    throw new ValidationError(`Start date must be no later than ${latestStart} (${MAX_DAYS_AHEAD} days after today)`);
  }
```

Use the new constant in the span calculation:

```ts
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / MS_PER_DAY + 1;
```

`src/db/store.ts`: replace the constructor with:

```ts
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => Date = () => new Date(),
  ) {}
```

and the first line of `addRequest` with:

```ts
    const { personId, startDate, endDate } = checkRequest(input, this.now());
```

### Step 4: run the tests and the build

Run: `npm test`
Expected: passes, all test files.

Run: `npm run build`
Expected: passes.

### Step 5: commit

```
git add src/leave/rules.ts src/db/store.ts test/rules.test.ts test/store.test.ts test/app.test.ts
git commit -m "Refuse leave that starts more than 730 days ahead"
```

## Task 2: state the limit in the README

**Files:**
- Modify: `README.md` (the request rules paragraph under "Pages and API")

No automated test: this is one sentence of documentation, checked by reading it (acceptance criterion 8).

### Step 1: edit

Replace the paragraph starting "A request counts Monday to Friday" with:

```markdown
A request counts Monday to Friday, both ends included. It needs at least one such day and covers at most 366 calendar days. It can start at most 730 days after today (UTC). Dates are `YYYY-MM-DD`, handled in UTC.
```

### Step 2: check

Run: `npm test`
Expected: passes.

Run: `npm run build`
Expected: passes.

### Step 3: commit

```
git add README.md
git commit -m "State the start date limit in the README"
```

## Acceptance criteria to tasks

| Criterion | Task | Covered by |
|---|---|---|
| 1. 731 days refused, message names limit and latest date | 1 | rules test "accepts a start 730 days ahead and refuses 731" |
| 2. 730 days accepted | 1 | same test |
| 3. API answers 400, nothing stored | 1 | app test "refuses a start too far ahead" |
| 4. Form answers 400 with message and typed dates | 1 | app test "refuses a start too far ahead in the form..." |
| 5. Same at 00:00:00Z and 23:59:59Z | 1 | rules test, both times |
| 6. Start year 2207 gets the limit message | 1 | rules test "reports a mistyped start year..." |
| 7. Tests use a fixed date or clock | 1 | fixed `today` and clocks in the three test files |
| 8. README states the limit | 2 | README sentence |
| 9. Clock read for each request | 1 | store test "reads its clock for each request" |

`test/server.test.ts` does not change: it runs the built server with the real clock, and its January 2027 dates stay inside the limit (past dates are allowed).
