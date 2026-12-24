# Team calendar page (issue-3) implementation plan

**Goal:** `GET /calendar?month=YYYY-MM` shows one month with who is away on each day.

**Architecture:** plain month functions in `src/leave/calendar.ts`, one overlap query in `src/db/store.ts`, a server-rendered view in `src/web/`. No client script, no new dependency, no schema change.

**Spec:** `zforge-evidence/issue-3/spec.md`

**Constraints**

- All dates are UTC. ISO strings `YYYY-MM-DD` with four-digit years compare correctly as text.
- Never call `Date.UTC(year, ...)` or `new Date(year, ...)`: both read years 0 to 99 as 19xx. Use `setUTCFullYear` or an ISO string.
- Imports end in `.js` (NodeNext). Only `npm ci`, `npm test` and `npm run build` may be run.
- TDD: write the test, see it fail, implement, see `npm test` and `npm run build` pass, commit.
- Run `npm ci` once first if `node_modules` is missing.

## Acceptance criteria to tasks

| AC | Tasks | AC | Tasks |
|---|---|---|---|
| 1 current month | 1, 4 | 8 bad month 400 | 1, 4 |
| 2 January 2027, 31 days | 1, 4 | 9 header link | 6 |
| 3 covered days | 2, 4 | 10 phone and grid | 5 |
| 4 crossing month edges | 2, 3, 4 | 11 escaped names | 4 |
| 5 once, alphabetical | 2 | 12 range ends | 1, 4 |
| 6 weekends | 2, 4, 5 | 13 first `month` wins | 4 |
| 7 previous and next | 1, 4 | 14 400 page link, no echo | 4 |

---

## Task 1: Month rules

**Files:** create `src/leave/calendar.ts`, create `test/calendar.test.ts`.

- [ ] **Write the failing test** `test/calendar.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { currentMonth, daysOfMonth, formatMonth, nextMonth, parseMonth, previousMonth } from '../src/leave/calendar.js';

const month = (text: string) => parseMonth(text)!;

describe('months', () => {
  it('reads a real month', () => {
    expect(parseMonth('2027-01')).toEqual({ year: 2027, month: 1 });
    expect(parseMonth('0000-12')).toEqual({ year: 0, month: 12 });
  });

  it.each(['2027-13', '2027-00', '2027-1', 'january', '2027-01-01', '', ' 2027-01', '2027-01\n', '12027-01'])(
    'refuses %j',
    (text) => {
      expect(parseMonth(text)).toBeUndefined();
    },
  );

  it('prints a month with four year digits', () => {
    expect(formatMonth({ year: 99, month: 3 })).toBe('0099-03');
  });

  it('steps across a year end', () => {
    expect(nextMonth(month('2026-12'))).toEqual(month('2027-01'));
    expect(previousMonth(month('2027-01'))).toEqual(month('2026-12'));
  });

  it('stops at the ends of the range', () => {
    expect(previousMonth(month('0000-01'))).toBeUndefined();
    expect(nextMonth(month('9999-12'))).toBeUndefined();
  });

  it('takes the current month in UTC', () => {
    expect(currentMonth(new Date('2027-01-31T23:30:00Z'))).toEqual(month('2027-01'));
    expect(currentMonth(new Date('2027-02-01T00:30:00+01:00'))).toEqual(month('2027-01'));
  });

  it('lists the days of a month with their weekday', () => {
    const days = daysOfMonth(month('2027-01'));
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: '2027-01-01', day: 1, weekday: 5 });
    expect(days[30]).toEqual({ date: '2027-01-31', day: 31, weekday: 0 });
  });

  it.each([
    ['2027-02', 28],
    ['2028-02', 29],
    ['2100-02', 28],
    ['0000-02', 29],
    ['9999-12', 31],
  ])('counts the days of %s', (text, count) => {
    expect(daysOfMonth(month(text))).toHaveLength(count);
  });

  it('does not read a year below 100 as 19xx', () => {
    expect(daysOfMonth(month('0000-01'))[0]).toEqual({ date: '0000-01-01', day: 1, weekday: 6 });
  });
});
```

- [ ] **Run** `npm test`. Expected: FAIL, `src/leave/calendar.js` cannot be found.
- [ ] **Implement** `src/leave/calendar.ts`:

```ts
// Months of the calendar, in UTC only, for the years 0000 to 9999.

export interface Month {
  year: number;
  /** 1 to 12. */
  month: number;
}

export interface Day {
  /** YYYY-MM-DD */
  date: string;
  day: number;
  /** 0 is Sunday, 6 is Saturday. */
  weekday: number;
}

export function parseMonth(text: string): Month | undefined {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : undefined;
}

export function formatMonth({ year, month }: Month): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function currentMonth(now: Date): Month {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function previousMonth({ year, month }: Month): Month | undefined {
  if (month > 1) return { year, month: month - 1 };
  return year > 0 ? { year: year - 1, month: 12 } : undefined;
}

export function nextMonth({ year, month }: Month): Month | undefined {
  if (month < 12) return { year, month: month + 1 };
  return year < 9999 ? { year: year + 1, month: 1 } : undefined;
}

export function daysOfMonth(month: Month): Day[] {
  const date = new Date(0);
  // Day 0 of the following month is the last day of this one. Unlike Date.UTC, this keeps years below 100.
  date.setUTCFullYear(month.year, month.month, 0);
  const count = date.getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    date.setUTCFullYear(month.year, month.month - 1, index + 1);
    return {
      date: `${formatMonth(month)}-${String(index + 1).padStart(2, '0')}`,
      day: index + 1,
      weekday: date.getUTCDay(),
    };
  });
}
```

- [ ] **Run** `npm test` (expected: passes) and `npm run build` (expected: passes).
- [ ] **Commit:** `Add month rules for the calendar`

## Task 2: Who is away

**Files:** modify `src/leave/calendar.ts`, modify `test/calendar.test.ts`.

- [ ] **Write the failing test.** Add `namesAway` to the import in `test/calendar.test.ts` and append:

```ts
const leave = (personId: number, personName: string, startDate: string, endDate: string) => ({
  personId,
  personName,
  startDate,
  endDate,
});

describe('who is away', () => {
  const away = (requests: ReturnType<typeof leave>[]) =>
    Object.fromEntries(
      daysOfMonth(month('2027-01'))
        .map((day) => [day.day, namesAway(day, requests)] as const)
        .filter(([, names]) => names.length > 0),
    );

  it('covers both ends and skips the weekend', () => {
    expect(away([leave(1, 'Asha', '2027-01-08', '2027-01-11')])).toEqual({ 8: ['Asha'], 11: ['Asha'] });
  });

  it('shows the covered days of requests that cross the month', () => {
    const requests = [leave(1, 'Asha', '2026-12-28', '2027-01-04'), leave(2, 'Ben', '2027-01-28', '2027-02-03')];
    expect(away(requests)).toEqual({ 1: ['Asha'], 4: ['Asha'], 28: ['Ben'], 29: ['Ben'] });
  });

  it('names a person once per day, in alphabetical order', () => {
    const requests = [
      leave(3, 'Zoe', '2027-01-04', '2027-01-04'),
      leave(2, 'émile', '2027-01-04', '2027-01-04'),
      leave(1, 'Asha', '2027-01-04', '2027-01-04'),
      leave(1, 'Asha', '2027-01-04', '2027-01-04'),
    ];
    expect(away(requests)).toEqual({ 4: ['Asha', 'émile', 'Zoe'] });
  });
});
```

- [ ] **Run** `npm test`. Expected: FAIL, `namesAway is not a function`.
- [ ] **Implement.** Append to `src/leave/calendar.ts`:

```ts
export interface Absence {
  personId: number;
  personName: string;
  startDate: string;
  endDate: string;
}

/** The people away on a day, once each, in alphabetical order. Nobody at a weekend. Every status counts. */
export function namesAway(day: Day, requests: Absence[]): string[] {
  if (day.weekday === 0 || day.weekday === 6) return [];
  const people = new Map<number, string>();
  for (const request of requests) {
    if (request.startDate <= day.date && day.date <= request.endDate) people.set(request.personId, request.personName);
  }
  return [...people.values()].sort((a, b) => a.localeCompare(b, 'en'));
}
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `Work out who is away on a day`

## Task 3: Requests that overlap a period

**Files:** modify `src/db/store.ts` (new method after `listRequests`), modify `test/store.test.ts`.

- [ ] **Write the failing test** inside `describe('LeaveStore', ...)`:

```ts
  it('lists the requests that overlap a period', () => {
    const store = newStore();
    const add = (startDate: string, endDate: string) => store.addRequest({ personId: 1, startDate, endDate }).id;
    add('2026-12-30', '2026-12-31');
    const intoIt = add('2026-12-31', '2027-01-01');
    const inside = add('2027-01-11', '2027-01-12');
    const outOfIt = add('2027-01-29', '2027-02-01');
    const around = add('2026-12-01', '2027-02-26');
    add('2027-02-01', '2027-02-02');
    const found = store.listRequestsBetween('2027-01-01', '2027-01-31').map((r) => r.id);
    expect(found).toEqual([around, intoIt, inside, outOfIt]);
  });
```

- [ ] **Run** `npm test`. Expected: FAIL, `store.listRequestsBetween is not a function`.
- [ ] **Implement** in `LeaveStore`:

```ts
  /** The requests with at least one date from first to last, both included. */
  listRequestsBetween(first: string, last: string): LeaveRequest[] {
    return this.db
      .prepare(`${SELECT_REQUESTS} WHERE r.start_date <= ? AND r.end_date >= ? ORDER BY r.start_date, r.id`)
      .all(last, first)
      .map(toRequest);
  }
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `List the requests that overlap a period`

## Task 4: The calendar route and page

**Files:** modify `src/web/views.ts`, modify `src/web/app.ts` (imports, `handle`, `createApp`), create `test/calendar-page.test.ts`.

- [ ] **Write the failing test** `test/calendar-page.test.ts`:

```ts
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { createApp } from '../src/web/app.js';
import { migrations } from './helpers.js';

let db: DatabaseSync;
let store: LeaveStore;
let server: ReturnType<typeof createApp>;
let base: string;

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db);
  server = createApp(store, () => new Date('2027-03-31T23:30:00Z'));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function get(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, type: response.headers.get('content-type'), html: await response.text() };
}

/** The day items of a calendar page: label, names and whether it is marked as a weekend. */
const daysIn = (html: string) =>
  html
    .split('<li class="day')
    .slice(1)
    .map((item) => ({
      weekend: item.slice(0, item.indexOf('"')).includes('weekend'),
      label: /<span class="day-label">([^<]*)<\/span>/.exec(item)?.[1],
      names: [...item.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]),
    }));

describe('calendar page', () => {
  it('shows the current month in UTC', async () => {
    const { status, type, html } = await get('/calendar');
    expect(status).toBe(200);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('<h1>March 2027</h1>');
  });

  it('lists every day of the asked month in order', async () => {
    const { status, html } = await get('/calendar?month=2027-01');
    expect(status).toBe(200);
    expect(html).toContain('<h1>January 2027</h1>');
    const days = daysIn(html);
    expect(days.map((day) => Number(day.label?.split(' ')[1]))).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(days[0]?.label).toBe('Fri 1');
    expect(days[30]?.label).toBe('Sun 31');
    expect(html).toContain('<li class="day starts-5">');
  });

  it('names who is away on weekdays and nobody at weekends', async () => {
    store.addRequest({ personId: 2, startDate: '2026-12-31', endDate: '2027-01-04' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' });
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.filter((day) => day.names.length > 0).map((day) => [day.label, day.names])).toEqual([
      ['Fri 1', ['Ben Okafor']],
      ['Mon 4', ['Asha Verma', 'Ben Okafor']],
    ]);
    expect(days.filter((day) => day.weekend).map((day) => day.label?.slice(0, 3))).toEqual(
      ['Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun'],
    );
  });

  it('links to the previous and next month across a year end', async () => {
    expect((await get('/calendar?month=2026-12')).html).toContain('<a href="/calendar?month=2027-01">Next month</a>');
    expect((await get('/calendar?month=2027-01')).html).toContain(
      '<a href="/calendar?month=2026-12">Previous month</a>',
    );
  });

  it('has no link past the ends of the range', async () => {
    const first = (await get('/calendar?month=0000-01')).html;
    expect(first).toContain('<h1>January 0000</h1>');
    expect(first).not.toContain('Previous month');
    expect(first).toContain('Next month');
    const last = (await get('/calendar?month=9999-12')).html;
    expect(last).toContain('<h1>December 9999</h1>');
    expect(last).not.toContain('Next month');
    expect(last).toContain('Previous month');
  });

  it('shows a name holding HTML as text', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<img src=x>');
    store.addRequest({ personId: 7, startDate: '2027-01-04', endDate: '2027-01-04' });
    const { html } = await get('/calendar?month=2027-01');
    expect(html).not.toContain('<img');
    expect(daysIn(html)[3]?.names).toEqual(['&lt;img src=x&gt;']);
  });

  it.each(['2027-13', '2027-00', '2027-1', 'january', '2027-01-01', ''])('refuses month %j', async (value) => {
    const { status, type, html } = await get(`/calendar?month=${value}`);
    expect(status).toBe(400);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('Month must be a real month as YYYY-MM, for example 2027-01');
    expect(html).toContain('<a href="/calendar?month=2027-03">');
  });

  it('does not repeat the refused value', async () => {
    const { html } = await get('/calendar?month=zzqq');
    expect(html).not.toContain('zzqq');
  });

  it('lets the first month decide', async () => {
    const good = await get('/calendar?month=2027-01&month=bad');
    expect(good.status).toBe(200);
    expect(good.html).toContain('<h1>January 2027</h1>');
    expect((await get('/calendar?month=bad&month=2027-01')).status).toBe(400);
  });
});
```

- [ ] **Run** `npm test`. Expected: FAIL, the calendar requests answer 404.
- [ ] **Implement the views.** In `src/web/views.ts` add the import and append the code:

```ts
import { type Day, formatMonth, type Month, nextMonth, previousMonth } from '../leave/calendar.js';
```

```ts
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthLink(month: Month | undefined, text: string): string {
  return month ? `<a href="/calendar?month=${formatMonth(month)}">${text}</a>` : '';
}

function dayItem(day: Day & { names: string[] }, index: number): string {
  const classes = ['day'];
  if (day.weekday === 0 || day.weekday === 6) classes.push('weekend');
  // The column of the first day in a week that starts on Monday: 1 to 7.
  if (index === 0) classes.push(`starts-${((day.weekday + 6) % 7) + 1}`);
  const names = day.names.map((name) => `<li>${escapeHtml(name)}</li>`).join('');
  const list = names ? `<ul class="names">${names}</ul>` : '';
  return `<li class="${classes.join(' ')}"><span class="day-label">${WEEKDAY_NAMES[day.weekday]} ${day.day}</span>${list}</li>`;
}

export function calendarPage(
  month: Month,
  days: (Day & { names: string[] })[],
  people: Person[],
  currentPersonId: number,
): string {
  const title = `${MONTH_NAMES[month.month - 1]} ${formatMonth(month).slice(0, 4)}`;
  const body = `<p class="months">${monthLink(previousMonth(month), 'Previous month')} ${monthLink(nextMonth(month), 'Next month')}</p>
<ol class="calendar">
${days.map(dayItem).join('\n')}
</ol>`;
  return page(title, body, people, currentPersonId);
}

export function calendarErrorPage(current: Month, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">Month must be a real month as YYYY-MM, for example 2027-01</p>
<p>${monthLink(current, 'Show the current month')}</p>`;
  return page('Calendar', body, people, currentPersonId);
}
```

- [ ] **Implement the route** in `src/web/app.ts`. Imports:

```ts
import { currentMonth, daysOfMonth, namesAway, parseMonth } from '../leave/calendar.js';
import { calendarErrorPage, calendarPage, newRequestPage, requestListPage } from './views.js';
```

Change the signature of `handle` to:

```ts
async function handle(store: LeaveStore, now: () => Date, req: IncomingMessage, res: ServerResponse): Promise<void> {
```

Add this case after `case 'GET /':`:

```ts
    case 'GET /calendar': {
      // get() returns the first value when month is given more than once.
      const wanted = new URLSearchParams(query.join('?')).get('month');
      const month = wanted === null ? currentMonth(now()) : parseMonth(wanted);
      const people = store.listPeople();
      const personId = currentPersonId(req, store);
      if (!month) return sendHtml(res, 400, calendarErrorPage(currentMonth(now()), people, personId));
      const days = daysOfMonth(month);
      const requests = store.listRequestsBetween(days[0]!.date, days.at(-1)!.date);
      const filled = days.map((day) => ({ ...day, names: namesAway(day, requests) }));
      return sendHtml(res, 200, calendarPage(month, filled, people, personId));
    }
```

Change `createApp` (`src/server.ts` stays as it is and gets the real time):

```ts
export function createApp(store: LeaveStore, now: () => Date = () => new Date()): Server {
  return createServer((req, res) => {
    handle(store, now, req, res).catch((error: unknown) => {
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `Add the calendar page`

## Task 5: Layout for phone and wide screens

**Files:** modify `src/web/html.ts` (`STYLES`), modify `test/calendar-page.test.ts`.

- [ ] **Write the failing test** inside `describe('calendar page', ...)`:

```ts
  it('stacks the days on a phone and uses a Monday-first grid from 40rem', async () => {
    const { html } = await get('/calendar?month=2027-01');
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const [narrow = '', wide = ''] = styles.split('@media (min-width: 40rem)');
    expect(narrow).toContain('.weekend { background: #eef1f4; color: #52606d; }');
    expect(narrow).toContain('.names li { overflow-wrap: anywhere; }');
    expect(narrow).not.toContain('grid');
    expect(wide).toContain('grid-template-columns: repeat(7, minmax(0, 1fr))');
    for (let column = 1; column <= 7; column += 1) {
      expect(wide).toContain(`.starts-${column} { grid-column-start: ${column}; }`);
    }
  });
```

- [ ] **Run** `npm test`. Expected: FAIL, the weekend rule is missing.
- [ ] **Implement.** Add at the end of `STYLES` in `src/web/html.ts`; the media query must stay last:

```css
  .months { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem; }
  .calendar { list-style: none; margin: 0; padding: 0; }
  .day { display: flex; gap: 0.75rem; padding: 0.4rem 0.5rem; border-bottom: 1px solid #d9e0e6; }
  .day-label { flex: none; width: 4rem; font-weight: 600; }
  .names { flex: 1; min-width: 0; list-style: none; margin: 0; padding: 0; }
  .names li { overflow-wrap: anywhere; }
  .weekend { background: #eef1f4; color: #52606d; }
  @media (min-width: 40rem) {
    .calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
    .day { flex-direction: column; gap: 0.25rem; min-height: 5rem; padding: 0.3rem; border: 1px solid #d9e0e6; font-size: 0.85rem; }
    .day-label { width: auto; }
    .starts-1 { grid-column-start: 1; }
    .starts-2 { grid-column-start: 2; }
    .starts-3 { grid-column-start: 3; }
    .starts-4 { grid-column-start: 4; }
    .starts-5 { grid-column-start: 5; }
    .starts-6 { grid-column-start: 6; }
    .starts-7 { grid-column-start: 7; }
  }
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `Lay the calendar out for phones and wide screens`

## Task 6: Calendar link in the header

**Files:** modify `src/web/html.ts` (the `nav` style and `<nav>` markup), modify `test/calendar-page.test.ts`.

- [ ] **Write the failing test** inside `describe('calendar page', ...)`:

```ts
  it('is linked from the header of every page, in a header that can wrap', async () => {
    for (const path of ['/', '/requests/new', '/calendar', '/calendar?month=bad']) {
      const { html } = await get(path);
      expect(html).toContain('<a href="/calendar">Calendar</a>');
      expect(html).toContain('nav { display: flex; flex-wrap: wrap; gap: 1rem; }');
    }
    const failed = await fetch(`${base}/requests`, {
      method: 'POST',
      body: new URLSearchParams({ startDate: 'x', endDate: 'x' }),
    });
    expect(failed.status).toBe(400);
    expect(await failed.text()).toContain('<a href="/calendar">Calendar</a>');
  });
```

- [ ] **Run** `npm test`. Expected: FAIL, the link is missing.
- [ ] **Implement** in `src/web/html.ts`: replace the `nav` rule with

```css
  nav { display: flex; flex-wrap: wrap; gap: 1rem; }
```

and the `<nav>` line with

```html
<nav><a href="/">Requests</a> <a href="/requests/new">New request</a> <a href="/calendar">Calendar</a></nav>
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `Link the calendar from every page`

## Task 7: Document the route

**Files:** modify `README.md` (routes table under "Pages and API"). Documentation only, so no new test.

- [ ] **Implement.** Add after the `GET /` row:

```markdown
| `GET /calendar?month=` | who is away, one month as `YYYY-MM`; without `month`, the current month in UTC |
```

- [ ] **Run** `npm test` (passes) and `npm run build` (passes).
- [ ] **Commit:** `Document the calendar page`

## Not covered by automated tests

The look at 375 pixels (AC 10) is checked through the viewport tag, the CSS rules and the markup only. A person should view `/calendar` in a narrow window.
