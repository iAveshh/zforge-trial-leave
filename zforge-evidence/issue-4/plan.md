# Plan: Export leave requests as CSV (issue-4)

Spec: `zforge-evidence/issue-4/spec.md`. Tier: medium. No migration, no new dependency.

Commands: only `npm ci` (once, before the first task, if `node_modules` is missing), `npm test` and `npm run build`. Run tasks in order; each ends with a green tree. The code is ESM: relative imports end in `.js`.

Acceptance criteria to tasks: 1, 2, 3 → tasks 3 and 4; 4, 5 → task 2 (and end to end in task 4); 6, 7 → tasks 1 and 4; 8, 9 → task 3; 10 → task 5.

## Task 1: period check

Files: `src/leave/rules.ts`, `test/rules.test.ts`.

1. Failing test. In `test/rules.test.ts` change the import to `import { checkPeriod, checkRequest, ValidationError } from '../src/leave/rules.js';` and append:

```ts
describe('checkPeriod', () => {
  it.each([
    [undefined, undefined],
    ['2027-02-08', undefined],
    [undefined, '2027-02-12'],
    ['2027-02-08', '2027-02-08'],
    ['2020-01-01', '2030-12-31'],
  ])('accepts from %j to %j', (from, to) => {
    expect(checkPeriod(from, to)).toEqual({ from, to });
  });

  it.each([
    ['', undefined, 'from must be a real date as YYYY-MM-DD'],
    ['8/2/2027', undefined, 'from must be a real date as YYYY-MM-DD'],
    ['2027-02-30', undefined, 'from must be a real date as YYYY-MM-DD'],
    [undefined, '', 'to must be a real date as YYYY-MM-DD'],
    [undefined, '2027-2-8', 'to must be a real date as YYYY-MM-DD'],
    ['2027-02-01', '2027-02-30', 'to must be a real date as YYYY-MM-DD'],
    ['2027-02-12', '2027-02-11', 'to must not be before from'],
  ])('refuses from %j to %j', (from, to, message) => {
    expect(() => checkPeriod(from, to)).toThrow(ValidationError);
    expect(() => checkPeriod(from, to)).toThrow(message);
  });
});
```

2. `npm test` → fails: `checkPeriod` is not a function.
3. Implement, at the end of `src/leave/rules.ts`:

```ts
/** The period of an export. Either end may be left out; there is no length limit. */
export function checkPeriod(from: string | undefined, to: string | undefined): { from?: string; to?: string } {
  for (const [name, value] of [['from', from], ['to', to]] as const) {
    if (value !== undefined && !isIsoDate(value)) {
      throw new ValidationError(`${name} must be a real date as YYYY-MM-DD`);
    }
  }
  if (from !== undefined && to !== undefined && to < from) {
    throw new ValidationError('to must not be before from');
  }
  return { from, to };
}
```

4. `npm test` → passes. `npm run build` → passes.
5. Commit: `Add the period check for the export`.

## Task 2: period filter in the store

Files: `src/db/store.ts`, `test/store.test.ts`.

1. Failing test. Inside `describe('LeaveStore', ...)` in `test/store.test.ts` add:

```ts
  it('lists the requests that have a day in the period', () => {
    const store = newStore();
    for (const [startDate, endDate] of [
      ['2027-02-01', '2027-02-05'], // before
      ['2027-02-04', '2027-02-08'], // touches from
      ['2027-02-09', '2027-02-10'], // inside
      ['2027-02-12', '2027-02-16'], // touches to
      ['2027-02-01', '2027-02-09'], // starts before
      ['2027-02-10', '2027-02-19'], // ends after
      ['2027-02-01', '2027-02-19'], // covers it
      ['2027-02-15', '2027-02-16'], // after
    ]) {
      store.addRequest({ personId: 1, startDate, endDate });
    }
    const ids = (filter: { from?: string; to?: string }) => store.listRequests(filter).map((r) => r.id);
    expect(ids({ from: '2027-02-08', to: '2027-02-12' })).toEqual([5, 7, 2, 3, 6, 4]);
    expect(ids({ from: '2027-02-08' })).toEqual([5, 7, 2, 3, 6, 4, 8]);
    expect(ids({ to: '2027-02-12' })).toEqual([1, 5, 7, 2, 3, 6, 4]);
    expect(ids({})).toEqual([1, 5, 7, 2, 3, 6, 4, 8]);
  });
```

2. `npm test` → the new test fails (the period is ignored, so every list holds all eight).
3. Implement: replace `listRequests` in `src/db/store.ts` with:

```ts
  /** `from` and `to` keep the requests that have at least one calendar day on that side of the date. */
  listRequests(filter: { personId?: number; from?: string; to?: string } = {}): LeaveRequest[] {
    const conditions: string[] = [];
    const values: (number | string)[] = [];
    const add = (condition: string, value: number | string | undefined) => {
      if (value === undefined) return;
      conditions.push(condition);
      values.push(value);
    };
    add('r.person_id = ?', filter.personId);
    add('r.end_date >= ?', filter.from);
    add('r.start_date <= ?', filter.to);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(`${SELECT_REQUESTS} ${where} ORDER BY r.start_date, r.id`)
      .all(...values)
      .map(toRequest);
  }
```

4. `npm test` → passes (the existing `personId` tests too). `npm run build` → passes.
5. Commit: `Filter leave requests by period`.

## Task 3: CSV text

Files: `src/web/csv.ts` (new), `test/csv.test.ts` (new).

1. Failing test, `test/csv.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { LeaveRequest } from '../src/db/store.js';
import { requestsCsv } from '../src/web/csv.js';

const request = (personName: string, status = 'pending'): LeaveRequest => ({
  id: 1,
  personId: 1,
  personName,
  startDate: '2027-01-04',
  endDate: '2027-01-08',
  status,
  createdAt: '2027-01-01T00:00:00Z',
  days: 5,
});

const HEADER = '\uFEFFName,First day,Last day,Days,Status\r\n';
const REST = ',2027-01-04,2027-01-08,5,pending\r\n';

/** A small CSV reader: quoted fields, doubled quotes, CRLF between rows. */
function parse(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
    row.push(quoted === undefined ? plain! : quoted.replaceAll('""', '"'));
    if (end === '\r\n') {
      rows.push(row);
      row = [];
    }
  }
  return rows;
}

describe('requestsCsv', () => {
  it('writes only the header row when there are no requests', () => {
    expect(requestsCsv([])).toBe(HEADER);
  });

  it('writes one row per request in the order given', () => {
    expect(requestsCsv([request('Ben Okafor'), request('Asha Verma')])).toBe(
      `${HEADER}"Ben Okafor"${REST}"Asha Verma"${REST}`,
    );
  });

  it.each(['Okafor, Ben', 'Ben "BJ" Okafor', 'Ben\nOkafor', 'Ben\r\nOkafor', 'Ben; Okafor'])(
    'keeps %j in one field',
    (name) => {
      expect(parse(requestsCsv([request(name)]).slice(1))[1]).toEqual([
        name,
        '2027-01-04',
        '2027-01-08',
        '5',
        'pending',
      ]);
    },
  );

  it.each(['=1+1', '+1', '-1', '@sum', '\tx', '\rx', '\nx'])('puts a quote in front of %j', (name) => {
    expect(requestsCsv([request(name)])).toBe(`${HEADER}"'${name}"${REST}`);
  });

  it('leaves a sign inside a name alone', () => {
    expect(requestsCsv([request('Anne-Marie')])).toBe(`${HEADER}"Anne-Marie"${REST}`);
  });

  it('quotes another column only when it needs it', () => {
    expect(requestsCsv([request('A', 'on, "hold"')])).toBe(
      `${HEADER}"A",2027-01-04,2027-01-08,5,"on, ""hold"""\r\n`,
    );
  });
});
```

2. `npm test` → `test/csv.test.ts` fails: cannot find `../src/web/csv.js`.
3. Implement `src/web/csv.ts`:

```ts
import type { LeaveRequest } from '../db/store.js';

const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

const field = (value: string) => (/[",\r\n]/.test(value) ? quote(value) : value);

/** A spreadsheet may run a cell that starts like this as a formula, so it gets a ' in front. */
const nameField = (name: string) => quote(/^[=+\-@\t\r\n]/.test(name) ? `'${name}` : name);

/** The requests as CSV with a byte order mark, so that Excel reads it as UTF-8. */
export function requestsCsv(requests: LeaveRequest[]): string {
  const rows = requests.map((request) =>
    [
      nameField(request.personName),
      ...[request.startDate, request.endDate, String(request.days), request.status].map(field),
    ].join(','),
  );
  return `\uFEFF${['Name,First day,Last day,Days,Status', ...rows].join('\r\n')}\r\n`;
}
```

4. `npm test` → passes. `npm run build` → passes.
5. Commit: `Write leave requests as CSV`.

## Task 4: the route

Files: `src/web/app.ts`, `test/app.test.ts`.

1. Failing test. In `test/app.test.ts` add before `describe('the rest', ...)`:

```ts
describe('CSV export', () => {
  const header = '\uFEFFName,First day,Last day,Days,Status\r\n';
  // response.text() would drop the byte order mark, so read the bytes.
  const text = async (response: Response) =>
    new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());

  it('downloads all requests as leave.csv', async () => {
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.addRequest({ personId: 1, ...week });
    const response = await request('/export.csv');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="leave.csv"');
    expect(await text(response)).toBe(
      `${header}"Asha Verma",2027-01-04,2027-01-08,5,pending\r\n"Ben Okafor",2027-02-01,2027-02-02,2,pending\r\n`,
    );
  });

  it('holds only the header row when nothing matches', async () => {
    store.addRequest({ personId: 1, ...week });
    expect(await text(await request('/export.csv?from=2027-03-01'))).toBe(header);
  });

  it.each([
    ['from=2027-01-08&to=2027-01-08', true],
    ['from=2027-01-09', false],
    ['to=2027-01-04', true],
    ['to=2027-01-03', false],
  ])('applies the period %s', async (query, included) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/export.csv?${query}`);
    expect(response.status).toBe(200);
    expect((await text(response)).includes('Asha Verma')).toBe(included);
  });

  it.each([
    ['from=', 'from must be a real date as YYYY-MM-DD'],
    ['from=2027-02-30', 'from must be a real date as YYYY-MM-DD'],
    ['to=tomorrow', 'to must be a real date as YYYY-MM-DD'],
    ['from=2027-02-02&to=2027-02-01', 'to must not be before from'],
  ])('refuses %s', async (query, message) => {
    const response = await request(`/export.csv?${query}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBeNull();
    expect(await response.text()).toBe(message);
  });
});
```

2. `npm test` → the new tests fail with status 404.
3. Implement in `src/web/app.ts`. Change the rules import to `import { checkPeriod, ValidationError } from '../leave/rules.js';`, add `import { requestsCsv } from './csv.js';` above the `./views.js` import, and add this case before `case 'GET /health':`:

```ts
    case 'GET /export.csv': {
      const params = new URLSearchParams(query.join('?'));
      let period;
      try {
        period = checkPeriod(params.get('from') ?? undefined, params.get('to') ?? undefined);
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        return sendText(res, 400, error.message);
      }
      res.writeHead(200, {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="leave.csv"',
      });
      res.end(requestsCsv(store.listRequests(period)));
      return;
    }
```

4. `npm test` → passes. `npm run build` → passes.
5. Commit: `Add GET /export.csv`.

## Task 5: link on the list page and README

Files: `src/web/views.ts`, `test/app.test.ts`, `README.md`.

1. Failing test. Inside `describe('pages', ...)` in `test/app.test.ts` add:

```ts
  it('links to the export, with and without requests', async () => {
    const link = '<a href="/export.csv">Download CSV</a>';
    expect(await (await request('/')).text()).toContain(link);
    store.addRequest({ personId: 1, ...week });
    expect(await (await request('/')).text()).toContain(link);
  });
```

2. `npm test` → the new test fails: the link is missing.
3. Implement in `requestListPage` in `src/web/views.ts`: rename `const body =` to `const list =` and replace the last line of the function with:

```ts
  const body = `<p><a href="/export.csv">Download CSV</a></p>\n${list}`;
  return page('Leave requests', body, people, currentPersonId);
```

4. In `README.md`, section "Pages and API", add after the `GET /api/requests?personId=` table row:

```
| `GET /export.csv?from=&to=` | download requests as `leave.csv`; see below |
```

and after the paragraph that starts "A request counts Monday to Friday" add:

```
The export holds all requests, or those with at least one day in the period. `from` and `to` are optional `YYYY-MM-DD` dates: leave a parameter out rather than empty. A date that is not real, or a `to` before `from`, is answered with 400. Two things may be unexpected: a name that starts with `=`, `+`, `-`, `@`, a tab or a line break gets a `'` in front, so that a spreadsheet does not run it as a formula; and Days counts the whole request, also when the period cuts it.
```

5. `npm test` → passes. `npm run build` → passes.
6. Commit: `Link to the CSV export and document it`.
