# Plan: report of days per type (issue-35)

Spec: `zforge-evidence/issue-35/spec.md` (AC1 to AC13). Tier: medium.

**Approach.** A plain counting function in `src/leave/report.ts`, a page in `src/web/views.ts`, one route in `src/web/app.ts`, a header link and a README row. No SQL, migration or dependency. The branch already holds cancelling: `listRequestsBetween` leaves cancelled requests out, and the counting function also excludes them by its own rule.

**Commands.** Only `npm test` and `npm run build`. Each task ends with both passing. `npm run build` compiles `src/` only. Formatting is not a step.

## Task 1: count the days per person and type (AC1 to AC6, and the rows of AC12)

Files: create `src/leave/report.ts`, create `test/report.test.ts`.

1. Write the failing test `test/report.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type CountedRequest, leaveReport, parseYear } from '../src/leave/report.js';

const people = [
  { id: 1, name: 'Asha Verma' },
  { id: 2, name: 'Ben Okafor' },
];

const request = (over: Partial<CountedRequest>): CountedRequest => ({
  personId: 1,
  type: 'holiday',
  startDate: '2027-02-01',
  endDate: '2027-02-01',
  dayPart: null,
  status: 'approved',
  ...over,
});

const zero = { holiday: 0, sick: 0, other: 0 };
const first = (year: string, requests: CountedRequest[]) => leaveReport(year, people, requests)[0]!;

describe('leaveReport', () => {
  it('lists every person in the given order, with zeros', () => {
    expect(leaveReport('2027', people, [])).toEqual([
      { person: people[0], days: zero, total: 0 },
      { person: people[1], days: zero, total: 0 },
    ]);
  });

  it('adds up each type and the total for each person', () => {
    const rows = leaveReport('2027', people, [
      request({}),
      request({ startDate: '2027-02-02', endDate: '2027-02-03', type: 'sick' }),
      request({ startDate: '2027-02-04', endDate: '2027-02-04', type: 'other' }),
      request({ startDate: '2027-02-08', endDate: '2027-02-09' }),
      request({ personId: 2, type: 'sick' }),
    ]);
    expect(rows.map((row) => [row.days, row.total])).toEqual([
      [{ holiday: 3, sick: 2, other: 1 }, 6],
      [{ holiday: 0, sick: 1, other: 0 }, 1],
    ]);
  });

  it.each([
    ['pending', 1],
    ['approved', 1],
    ['declined', 0],
    ['cancelled', 0],
    ['something else', 0],
  ])('counts a %s request as %d', (status, total) => {
    expect(first('2027', [request({ status })]).total).toBe(total);
  });

  it('leaves out weekends and listed holidays', () => {
    // Monday 25 to Sunday 31 January, with Republic Day on the 26th.
    expect(first('2027', [request({ startDate: '2027-01-25', endDate: '2027-01-31' })]).total).toBe(4);
  });

  it('splits a request across New Year', () => {
    // Monday 28 December to Tuesday 5 January; 1 January is a holiday.
    const requests = [request({ startDate: '2026-12-28', endDate: '2027-01-05' })];
    expect(first('2026', requests).total).toBe(4);
    expect(first('2027', requests).total).toBe(2);
    expect(first('2028', requests).total).toBe(0);
  });

  it('counts half a day as 0.5 in the year of its date only', () => {
    const half = [request({ dayPart: 'morning', type: 'sick' })];
    expect(first('2027', half)).toMatchObject({ days: { holiday: 0, sick: 0.5, other: 0 }, total: 0.5 });
    expect(first('2026', half).total).toBe(0);
    expect(first('2028', half).total).toBe(0);
  });

  it('still counts a stored half day whose date is a listed holiday', () => {
    const half = request({ startDate: '2027-01-26', endDate: '2027-01-26', dayPart: 'afternoon' });
    expect(first('2027', [half]).total).toBe(0.5);
  });
});

describe('parseYear', () => {
  it.each(['0000', '2027', '9999'])('takes %j', (text) => {
    expect(parseYear(text)).toBe(text);
  });

  it.each(['', '27', '20270', 'abcd', '2027-01', ' 2027', '-027'])('refuses %j', (text) => {
    expect(parseYear(text)).toBeUndefined();
  });
});
```

2. Run `npm test`. Expected: fails, `../src/leave/report.js` cannot be found.
3. Implement `src/leave/report.ts`:

```ts
// The days of leave per person and type in one year.

import { countLeaveDays } from './days.js';
import type { DayPart, LeaveType } from './rules.js';

export interface CountedRequest {
  personId: number;
  type: LeaveType;
  startDate: string;
  endDate: string;
  /** null for whole days. */
  dayPart: DayPart | null;
  status: string;
}

export interface ReportRow<P> {
  person: P;
  days: Record<LeaveType, number>;
  total: number;
}

/** Any other status, such as declined or cancelled, is left out. */
const COUNTED_STATUSES = ['pending', 'approved'];

/** A year written as exactly four digits. */
export function parseYear(text: string): string | undefined {
  return /^\d{4}$/.test(text) ? text : undefined;
}

/** One row per person, in the order given. Only the days inside the year count. `year` is four digits. */
export function leaveReport<P extends { id: number }>(
  year: string,
  people: readonly P[],
  requests: readonly CountedRequest[],
): ReportRow<P>[] {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const rows = new Map(
    people.map((person): [number, ReportRow<P>] => [
      person.id,
      { person, days: { holiday: 0, sick: 0, other: 0 }, total: 0 },
    ]),
  );
  for (const { personId, type, startDate, endDate, dayPart, status } of requests) {
    const row = rows.get(personId);
    if (!row || !COUNTED_STATUSES.includes(status) || startDate > last || endDate < first) continue;
    // A half day has one date, which the line above has placed in the year.
    const days =
      dayPart === null
        ? countLeaveDays(startDate < first ? first : startDate, endDate > last ? last : endDate)
        : 0.5;
    row.days[type] += days;
    row.total += days;
  }
  return [...rows.values()];
}
```

4. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
5. Commit: `feat: count leave days per person and type for a year`

## Task 2: the report page and its route (AC1 to AC8, AC10, AC12, AC13)

Files: create `test/report-page.test.ts`; edit `src/web/views.ts`, `src/web/app.ts`, `test/app.test.ts`.

1. Write the failing test `test/report-page.test.ts`. The store clock is 2027-01-04, so requests may start from 2026-12-28 on. The server clock is in 2026 to show that the default year comes from it.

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
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
  server = createApp(store, () => {}, () => new Date('2026-12-31T23:30:00Z'));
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

/** The cells of each body row. */
const rowsIn = (html: string) =>
  [...(/<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1] ?? '').matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1]!.matchAll(/<td>([\s\S]*?)<\/td>/g)].map((cell) => cell[1]!),
  );

const link = (id: number, name: string) => `<a href="/people/${id}">${name}</a>`;

describe('report page', () => {
  it('shows the days of each type and the total for everyone, by id', async () => {
    store.addRequest({ personId: 1, startDate: '2027-01-25', endDate: '2027-01-31' });
    store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-01', type: 'sick', dayPart: 'morning' });
    store.addRequest({ personId: 2, startDate: '2026-12-28', endDate: '2027-01-05', type: 'other' });
    const declined = store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.answerRequest(declined.id, 'declined', 6);
    const cancelled = store.addRequest({ personId: 4, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.cancelRequest(cancelled.id, 4);
    const approved = store.addRequest({ personId: 5, startDate: '2027-02-01', endDate: '2027-02-02', type: 'sick' });
    store.answerRequest(approved.id, 'approved', 6);

    const { status, type, html } = await get('/report?year=2027');
    expect(status).toBe(200);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('<h1>Leave report 2027</h1>');
    expect(html).toContain('Pending and approved requests are counted. Declined and cancelled requests are not.');
    expect(html).toContain('<tr><th>Name</th><th>holiday</th><th>sick</th><th>other</th><th>Total</th></tr>');
    expect(rowsIn(html)).toEqual([
      [link(1, 'Asha Verma'), '4', '0.5', '0', '4.5'],
      [link(2, 'Ben Okafor'), '0', '0', '2', '2'],
      [link(3, 'Carla Mendes'), '0', '0', '0', '0'],
      [link(4, 'Dmitri Sokolov'), '0', '0', '0', '0'],
      [link(5, 'Elin Haugen'), '0', '2', '0', '2'],
      [link(6, 'Farid Haddad'), '0', '0', '0', '0'],
    ]);
    expect(rowsIn((await get('/report?year=2026')).html)[1]).toEqual([link(2, 'Ben Okafor'), '0', '0', '4', '4']);
  });

  it('shows the current year in UTC without year', async () => {
    const zone = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati';
    try {
      const { status, html } = await get('/report');
      expect(status).toBe(200);
      expect(html).toContain('<h1>Leave report 2026</h1>');
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('escapes names', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<img src=x>');
    const { html } = await get('/report?year=2027');
    expect(html).not.toContain('<img');
    expect(rowsIn(html)[6]?.[0]).toBe(link(7, '&lt;img src=x&gt;'));
  });

  it.each(['', '27', '20270', 'abcd', '2027-01'])('refuses year %j', async (value) => {
    const { status, type, html } = await get(`/report?year=${value}`);
    expect(status).toBe(400);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('Year must be four digits, for example 2027');
    expect(html).toContain('<a href="/report">Show the current year</a>');
  });

  it('does not repeat the refused value', async () => {
    expect((await get('/report?year=zzqq')).html).not.toContain('zzqq');
  });

  it('lets the first year decide', async () => {
    expect((await get('/report?year=2027&year=bad')).html).toContain('<h1>Leave report 2027</h1>');
    expect((await get('/report?year=bad&year=2027')).status).toBe(400);
  });

  it.each(['0000', '9999'])('serves the year %s', async (year) => {
    const { status, html } = await get(`/report?year=${year}`);
    expect(status).toBe(200);
    expect(rowsIn(html)).toHaveLength(6);
  });
});
```

In `test/app.test.ts`, add `['/report', 'GET'],` to the `table` of `describe('wrong method')`, after `['/calendar', 'GET'],` (AC10).

2. Run `npm test`. Expected: fails, `/report` answers 404.
3. Implement.

`src/web/views.ts`: add the import `import type { ReportRow } from '../leave/report.js';` and append:

```ts
export function reportPage(year: string, rows: ReportRow<Person>[], people: Person[], currentPersonId: number): string {
  const head = ['Name', ...LEAVE_TYPES, 'Total'].map((title) => `<th>${title}</th>`).join('');
  const lines = rows
    .map(({ person, days, total }) => {
      const cells = [...LEAVE_TYPES.map((type) => days[type]), total].map((count) => `<td>${count}</td>`).join('');
      return `<tr><td><a href="/people/${person.id}">${escapeHtml(person.name)}</a></td>${cells}</tr>`;
    })
    .join('\n');
  const body = `<p>Pending and approved requests are counted. Declined and cancelled requests are not.</p>
<table>
<thead><tr>${head}</tr></thead>
<tbody>
${lines}
</tbody>
</table>`;
  return page(`Leave report ${year}`, body, people, currentPersonId);
}

export function reportErrorPage(people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">Year must be four digits, for example 2027</p>
<p><a href="/report">Show the current year</a></p>`;
  return page('Leave report', body, people, currentPersonId);
}
```

`src/web/app.ts`:

- Import `import { leaveReport, parseYear } from '../leave/report.js';` and add `reportErrorPage` and `reportPage` to the import from `./views.js`.
- In `KNOWN_PATHS`, after the calendar entry: `[/^\/report$/, 'GET'],`
- In the `switch`, after `case 'GET /calendar'`:

```ts
    case 'GET /report': {
      // get() returns the first value when year is given more than once.
      const wanted = new URLSearchParams(query).get('year');
      const year = wanted === null ? String(now().getUTCFullYear()).padStart(4, '0') : parseYear(wanted);
      const people = store.listPeople();
      const personId = currentPersonId(req, people);
      if (year === undefined) return sendHtml(res, 400, reportErrorPage(people, personId));
      const requests = store.listRequestsBetween(`${year}-01-01`, `${year}-12-31`);
      return sendHtml(res, 200, reportPage(year, leaveReport(year, people, requests), people, personId));
    }
```

4. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
5. Commit: `feat: add the report page at GET /report`

## Task 3: header link (AC9)

Files: edit `test/report-page.test.ts`, `src/web/html.ts`.

1. Add the failing test inside `describe('report page')`:

```ts
  it('is linked from the header of every page', async () => {
    for (const path of ['/', '/requests/new', '/calendar', '/people/1', '/report', '/report?year=bad']) {
      expect((await get(path)).html).toContain('<a href="/report">Report</a>');
    }
  });
```

2. Run `npm test`. Expected: this test fails.
3. In `src/web/html.ts`, in the `<nav>` line of `page`, add ` <a href="/report">Report</a>` after the Calendar link.
4. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
5. Commit: `feat: link the report from the header`

## Task 4: README row (AC11)

Files: edit `test/docs.test.ts`, `README.md`.

1. Add the failing test inside `describe('documents')` in `test/docs.test.ts`:

```ts
  it('describes the report page in the README', () => {
    expect(readFile('README.md')).toContain('| `GET /report?year=` |');
  });
```

2. Run `npm test`. Expected: this test fails.
3. In the table under `## Pages and API` in `README.md`, after the two `GET /calendar?month=` rows, add:

```
| `GET /report?year=` | days of holiday, sick and other leave and their total for each person in one year, as four digits; without `year`, the current year in UTC. Pending and approved requests are counted, declined and cancelled ones are not; only the days inside the year count; any other `year` gets 400 |
```

4. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
5. Commit: `docs: describe the report page in the README`

## Coverage

| AC | Task |
|---|---|
| 1, 2, 3, 4, 5, 6 | 1, 2 |
| 7, 8, 10, 12, 13 | 2 (8 also 1) |
| 9 | 3 |
| 11 | 4 |

## Notes

- `README.md` already has leftovers from an earlier merge (two calendar rows, two `GET /health` rows, two counting paragraphs, and table rows outside the table). They are outside this spec and are left as they are.
