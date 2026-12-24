# Plan: do not count public holidays as leave days (issue-2)

Spec: `zforge-evidence/issue-2/spec.md`. Tier: medium. Three tasks, in order; each leaves the tree green.

**Approach:** one fixed list in `src/leave/holidays.ts`; `countLeaveDays` skips the listed dates, so the check, the list page and both API responses follow with no change of their own; the new request page lists the coming holidays. No database, migration, dependency or route changes.

**Commands:** only `npm ci` (once, if `node_modules` is missing), `npm test` and `npm run build`.

**Type safety:** CI also runs `npm run typecheck` over `src` and `test`. A run cannot execute it, and neither allowed command type-checks the tests. Keep the test code below fully typed (no implicit `any`, `.js` on relative imports).

## Task 1: the holiday list (criterion 1)

Files: create `src/leave/holidays.ts`, create `test/holidays.test.ts`.

1. Write the failing test, `test/holidays.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { HOLIDAYS, holidaysFrom } from '../src/leave/holidays.js';

describe('HOLIDAYS', () => {
  it('holds the fixed list, in date order', () => {
    expect(HOLIDAYS).toEqual([
      { date: '2027-01-01', name: "New Year's Day" },
      { date: '2027-01-26', name: 'Republic Day' },
      { date: '2027-03-26', name: 'Good Friday' },
      { date: '2027-12-24', name: 'Christmas holiday' },
    ]);
  });
});

describe('holidaysFrom', () => {
  it.each([
    ['2026-12-31', ['2027-01-01', '2027-01-26', '2027-03-26', '2027-12-24']],
    ['2027-01-26', ['2027-01-26', '2027-03-26', '2027-12-24']],
    ['2027-01-27', ['2027-03-26', '2027-12-24']],
    ['2027-12-25', []],
  ])('gives the holidays on or after %s', (date, dates) => {
    expect(holidaysFrom(date).map((holiday) => holiday.date)).toEqual(dates);
  });
});
```

2. Run `npm test`. Expected: fails, `src/leave/holidays.js` cannot be found.
3. Implement `src/leave/holidays.ts`:

```ts
// The public holidays. They are not counted as leave days. Add later ones here, in date order.

export interface Holiday {
  readonly date: string;
  readonly name: string;
}

export const HOLIDAYS: readonly Holiday[] = [
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-01-26', name: 'Republic Day' },
  { date: '2027-03-26', name: 'Good Friday' },
  { date: '2027-12-24', name: 'Christmas holiday' },
];

/** The holidays dated on or after an ISO date. */
export function holidaysFrom(date: string): Holiday[] {
  return HOLIDAYS.filter((holiday) => holiday.date >= date);
}
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `Add the fixed list of public holidays`.

## Task 2: holidays are not counted (criteria 2, 3, 4, 6)

Files: modify `src/leave/days.ts`, `README.md`, `test/days.test.ts`, `test/rules.test.ts`, `test/store.test.ts`, `test/app.test.ts`. `src/leave/rules.ts`, `src/db/store.ts` and `src/web/app.ts` need no change for this task.

1. Write the failing tests.

In `test/days.test.ts`, inside `describe('countLeaveDays', ...)`, after `it('crosses a year end', ...)`:

```ts
  it('does not count a holiday on a weekday', () => {
    expect(countLeaveDays('2027-01-25', '2027-01-29')).toBe(4);
  });

  it('is not changed by a holiday on a weekend', () => {
    const weekend = [
      { date: '2027-01-09', name: 'A Saturday' },
      { date: '2027-01-10', name: 'A Sunday' },
    ];
    expect(countLeaveDays('2027-01-08', '2027-01-11', weekend)).toBe(2);
  });
```

In `test/rules.test.ts`, inside `describe('checkRequest', ...)`:

```ts
  it('refuses a period of only weekend days and holidays', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-01-03' })).toThrow(
      'The period has no working day',
    );
  });
```

In `test/store.test.ts`, inside `describe('LeaveStore', ...)`:

```ts
  it('keeps and lists a saved request that now has no leave day', () => {
    const { db } = openDatabase(':memory:', migrations);
    db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (?, ?, ?)').run(
      1,
      '2027-01-01',
      '2027-01-03',
    );
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ startDate: '2027-01-01', days: 0 }]);
  });
```

In `test/app.test.ts`, before `describe('the rest', ...)`:

```ts
describe('public holidays', () => {
  const holidayWeek = { startDate: '2027-01-25', endDate: '2027-01-29' };
  const closed = { startDate: '2027-01-01', endDate: '2027-01-03' };

  it('reports the same count on the list page and from the API', async () => {
    const posted = await postJson(JSON.stringify({ personId: 1, ...holidayWeek }));
    expect(posted.status).toBe(201);
    expect(await posted.json()).toMatchObject({ days: 4 });
    expect(await (await request('/api/requests')).json()).toMatchObject([{ days: 4 }]);
    expect(await (await request('/')).text()).toContain('<td>4</td>');
  });

  it('refuses a period with no working day on the form', async () => {
    const response = await postForm('/requests', closed);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('The period has no working day');
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a period with no working day through the API', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...closed }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The period has no working day' });
    expect(store.listRequests()).toEqual([]);
  });
});
```

2. Run `npm test`. Expected: the new tests fail (counts are one too high, the closed period is accepted), except the weekend-holiday test, which already passes.
3. Implement. In `src/leave/days.ts` add the import below the header comment and replace `countLeaveDays`:

```ts
import { type Holiday, HOLIDAYS } from './holidays.js';
```

```ts
/** Monday to Friday from start to end, both included, without the holidays. */
export function countLeaveDays(start: string, end: string, holidays: readonly Holiday[] = HOLIDAYS): number {
  const closed = new Set(holidays.map((holiday) => holiday.date));
  let days = 0;
  for (let time = Date.parse(start); time <= Date.parse(end); time += DAY_MS) {
    const date = new Date(time);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !closed.has(date.toISOString().slice(0, 10))) days += 1;
  }
  return days;
}
```

In `README.md`, replace the line starting `A request counts Monday to Friday` with:

```
A request counts Monday to Friday, both ends included, but not the public holidays listed in `src/leave/holidays.ts`. It needs at least one counted day and covers at most 366 calendar days. Dates are `YYYY-MM-DD`, handled in UTC.
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `Do not count public holidays as leave days`.

## Task 3: coming holidays on the new request page (criterion 5)

Files: modify `src/web/views.ts`, `src/web/app.ts`, `src/web/html.ts`, `test/app.test.ts`.

1. Write the failing tests. In `test/app.test.ts` change the vitest import to include `vi`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
```

Add before `describe('the rest', ...)`:

```ts
describe('coming holidays', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // Only the date is faked, so the server and fetch keep their real timers.
  const on = (now: string) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
  };

  const newPage = async () => (await request('/requests/new')).text();
  const formError = async () =>
    (await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' })).text();

  it.each([
    ['the new page', newPage],
    ['the form shown with an error', formError],
  ])('lists holidays from today on, in date order, on %s', async (_name, load) => {
    on('2027-01-26T23:59:59Z');
    const html = await load();
    expect(html).toContain('Coming public holidays');
    expect(html).not.toContain('2027-01-01');
    expect(html).not.toContain('New Year');
    const places = [
      '<span class="date">2027-01-26</span> Republic Day',
      '<span class="date">2027-03-26</span> Good Friday',
      '<span class="date">2027-12-24</span> Christmas holiday',
    ].map((text) => html.indexOf(text));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(html.indexOf('</form>', html.indexOf('action="/requests"'))).toBeLessThan(places[0]!);
  });

  it('escapes the names', async () => {
    on('2026-12-31T00:00:00Z');
    expect(await newPage()).toContain('New Year&#39;s Day');
  });

  it('says when none is left', async () => {
    on('2027-12-25T00:00:00Z');
    const html = await newPage();
    expect(html).toContain('No coming holidays are listed.');
    expect(html).not.toContain('Christmas holiday');
  });

  it('lets a long name wrap on a narrow page', async () => {
    expect(await newPage()).toContain('.holidays li { overflow-wrap: anywhere; }');
  });
});
```

2. Run `npm test`. Expected: the new tests fail, the page has no holiday section.
3. Implement.

In `src/web/views.ts` add the import:

```ts
import { holidaysFrom } from '../leave/holidays.js';
```

Add above `newRequestPage`:

```ts
function comingHolidays(today: string): string {
  const items = holidaysFrom(today)
    .map((holiday) => `<li><span class="date">${escapeHtml(holiday.date)}</span> ${escapeHtml(holiday.name)}</li>`)
    .join('\n');
  const list = items ? `<ul class="holidays">\n${items}\n</ul>` : '<p>No coming holidays are listed.</p>';
  return `<h2>Coming public holidays</h2>\n${list}`;
}
```

Change the signature of `newRequestPage` to take today's date before the optional form:

```ts
export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  today: string,
  form: { startDate: string; endDate: string; error?: string } = { startDate: '', endDate: '' },
): string {
```

and end its `body` template with the section after the form:

```ts
<button type="submit">Send request</button>
</form>
${comingHolidays(today)}`;
```

In `src/web/app.ts` add below `toId`:

```ts
/** Today's ISO date in UTC. */
const todayUtc = () => new Date().toISOString().slice(0, 10);
```

and pass it at both calls:

```ts
return sendHtml(res, 200, newRequestPage(store.listPeople(), currentPersonId(req, store), todayUtc()));
```

```ts
return sendHtml(res, 400, newRequestPage(store.listPeople(), personId, todayUtc(), filled));
```

In `src/web/html.ts` add to `STYLES`, after the `.date` rule:

```css
  .holidays li { overflow-wrap: anywhere; }
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `Show the coming public holidays on the new request page`.

## Criteria map

| Criterion | Task |
|---|---|
| 1 fixed list | 1 |
| 2 counts 4 days | 2 |
| 3 weekend holiday changes nothing | 2 |
| 4 refused on the form and the API, nothing saved | 2 |
| 5 coming holidays on the new request page | 3 |
| 6 same count on list page, GET and POST | 2 |
