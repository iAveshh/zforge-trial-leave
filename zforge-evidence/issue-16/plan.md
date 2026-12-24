# Plan: sort the list page by name, start date or days (issue-16, #16)

Spec: `zforge-evidence/issue-16/spec.md`. Tier: medium.

**Goal:** `GET /?sort=name|start|days` orders the list page; the column titles link to these orders and the one in use carries `aria-sort="ascending"`.

**Architecture:** a plain function in `src/leave/sort.ts` orders the list the store returns. The route in `src/web/app.ts` reads and checks `sort`; the view in `src/web/views.ts` renders the header. Store, SQL, schema and API do not change. No new dependency.

**Commands:** only `npm ci` (once, if `node_modules` is missing), `npm test` and `npm run build`. The build compiles `src/` with type checking, so it must pass after every task.

## Task 1: order requests by name, start date or days (AC 1, 2, 3)

Files: create `src/leave/sort.ts`, create `test/sort.test.ts`.

1. Write the failing test, `test/sort.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { LeaveRequest } from '../src/db/store.js';
import { sortRequests } from '../src/leave/sort.js';

const request = (id: number, personName: string, startDate: string, days: number): LeaveRequest => ({
  id,
  personId: id,
  personName,
  startDate,
  endDate: startDate,
  status: 'pending',
  createdAt: '2026-12-01T00:00:00Z',
  days,
});

// In the store's order: start date, then id.
const stored = [
  request(1, 'Carla', '2027-01-04', 10),
  request(3, 'ben', '2027-01-04', 2),
  request(2, 'Ben', '2027-01-11', 2),
  request(4, 'Asha', '2027-01-18', 5),
  request(5, 'ben', '2027-01-25', 5),
];
const ids = (requests: LeaveRequest[]) => requests.map((each) => each.id);

describe('sortRequests', () => {
  it('orders by name without regard to letter case, equal names by start date', () => {
    expect(ids(sortRequests(stored, 'name'))).toEqual([4, 3, 2, 5, 1]);
  });

  it('keeps the start date order it was given', () => {
    expect(ids(sortRequests(stored, 'start'))).toEqual([1, 3, 2, 4, 5]);
  });

  it('orders by days as numbers, equal counts by start date', () => {
    expect(ids(sortRequests(stored, 'days'))).toEqual([3, 2, 4, 5, 1]);
  });

  it('does not change the list it was given', () => {
    sortRequests(stored, 'name');
    expect(ids(stored)).toEqual([1, 3, 2, 4, 5]);
  });
});
```

2. Run `npm test`. Expected: `test/sort.test.ts` fails because `../src/leave/sort.js` does not exist.
3. Implement `src/leave/sort.ts`:

```ts
import type { LeaveRequest } from '../db/store.js';

export const SORT_KEYS = ['name', 'start', 'days'] as const;

export type SortKey = (typeof SORT_KEYS)[number];

export const isSortKey = (value: string): value is SortKey => (SORT_KEYS as readonly string[]).includes(value);

// 'accent': letter case is ignored, accents are not.
const names = new Intl.Collator('en', { sensitivity: 'accent' });

const COMPARE: Record<SortKey, (a: LeaveRequest, b: LeaveRequest) => number> = {
  name: (a, b) => names.compare(a.personName, b.personName),
  start: () => 0,
  days: (a, b) => a.days - b.days,
};

/** A sorted copy. The list must be in start date, then id order: the sort is stable, so ties keep it. */
export function sortRequests(requests: LeaveRequest[], key: SortKey): LeaveRequest[] {
  return [...requests].sort(COMPARE[key]);
}
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: order leave requests by name, start date or days (issue-16)`

## Task 2: `GET /` reads `sort` (AC 1, 2, 3, 4, 7)

Files: modify `src/web/app.ts`, modify `test/app.test.ts`.

1. Write the failing tests: add inside `describe('pages', ...)` in `test/app.test.ts`:

```ts
  // Request 1: Ben, later, 2 days. Request 2: Asha, earlier, 10 days.
  const addTwoToSort = () => {
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-15' });
  };
  const namesListed = (html: string) => [...html.matchAll(/<tr>\n<td>([^<]*)<\/td>/g)].map((match) => match[1]);

  it.each([
    ['/', ['Asha Verma', 'Ben Okafor']],
    ['/?other=1', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=start', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=name', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=days', ['Ben Okafor', 'Asha Verma']],
  ])('lists the requests in order on %s', async (path, names) => {
    addTwoToSort();
    const response = await request(path);
    expect(response.status).toBe(200);
    expect(namesListed(await response.text())).toEqual(names);
  });

  it('orders by name rather than by start date', async () => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-01' });
    expect(namesListed(await (await request('/?sort=name')).text())).toEqual(['Asha Verma', 'Ben Okafor']);
    expect(namesListed(await (await request('/?sort=start')).text())).toEqual(['Ben Okafor', 'Asha Verma']);
  });

  it.each(['sort=status', 'sort=', 'sort', 'sort=Name', 'sort=name&sort=name', 'sort=days&sort=name'])(
    'refuses %s, with or without requests',
    async (query) => {
      for (const add of [false, true]) {
        if (add) addTwoToSort();
        const response = await request(`/?${query}`);
        expect(response.status).toBe(400);
        expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
        expect(await response.text()).toBe('Unknown sort order');
      }
    },
  );
```

2. Run `npm test`. Expected: the `/?sort=days` case, "orders by name rather than by start date" and all refusal cases fail (the list is still in start date order, with status 200); the others pass.
3. Implement in `src/web/app.ts`. Add the import after the `rules.js` import:

```ts
import { isSortKey, sortRequests } from '../leave/sort.js';
```

Replace the `GET /` case with:

```ts
    case 'GET /': {
      const given = new URLSearchParams(query.join('?')).getAll('sort');
      const sort = given.length === 0 ? 'start' : given[0]!;
      if (given.length > 1 || !isSortKey(sort)) return sendText(res, 400, 'Unknown sort order');
      const requests = sortRequests(store.listRequests(), sort);
      return sendHtml(res, 200, requestListPage(requests, store.listPeople(), currentPersonId(req, store)));
    }
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: sort the list page with the sort parameter (issue-16)`

## Task 3: column titles link and mark the order in use (AC 5, 6)

Files: modify `src/web/views.ts`, `src/web/app.ts`, `test/app.test.ts`.

1. Write the failing test: add inside `describe('pages', ...)`, after the tests of Task 2:

```ts
  it.each([
    ['/', 'start'],
    ['/?sort=name', 'name'],
    ['/?sort=start', 'start'],
    ['/?sort=days', 'days'],
  ])('links the column titles and marks the order in use on %s', async (path, used) => {
    addTwoToSort();
    const html = await (await request(path)).text();
    const cell = (key: string, title: string) =>
      `<th${key === used ? ' aria-sort="ascending"' : ''}><a href="/?sort=${key}">${title}</a></th>`;
    expect(html).toContain(
      `<tr>${cell('name', 'Name')}${cell('start', 'Dates')}${cell('days', 'Days')}<th>Status</th></tr>`,
    );
    expect(html.match(/aria-sort/g)).toHaveLength(1);
  });
```

2. Run `npm test`. Expected: the four new cases fail because the header cells are plain text.
3. Implement. In `src/web/views.ts`, add the import:

```ts
import type { SortKey } from '../leave/sort.js';
```

Change the start of `requestListPage` to:

```ts
export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  sort: SortKey,
): string {
  const column = (key: SortKey, title: string) =>
    `<th${key === sort ? ' aria-sort="ascending"' : ''}><a href="/?sort=${key}">${title}</a></th>`;
```

Replace the `<thead>` line with:

```ts
<thead><tr>${column('name', 'Name')}${column('start', 'Dates')}${column('days', 'Days')}<th>Status</th></tr></thead>
```

In `src/web/app.ts`, pass the order to the view:

```ts
      return sendHtml(res, 200, requestListPage(requests, store.listPeople(), currentPersonId(req, store), sort));
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: link the column titles and mark the order in use (issue-16)`

## Task 4: README route table (spec design, last point)

Files: modify `README.md`. Documentation only, so no new test.

1. In the "Pages and API" table, replace the row `| \`GET /\` | list of requests |` with:

```markdown
| `GET /?sort=` | list of requests, ordered by `start` (the default), `name` or `days`, ascending; any other value gets 400 |
```

2. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
3. Commit: `docs: document the sort parameter (issue-16)`

## Acceptance criteria map

| Criterion | Tasks |
|---|---|
| 1 name order, case ignored, ties by start date | 1, 2 |
| 2 `sort=start` | 1, 2 |
| 3 days as numbers, ties by start date | 1, 2 |
| 4 default is start date | 2 |
| 5 titles are links | 3 |
| 6 `aria-sort` on the column in use only | 3 |
| 7 unknown, empty, differently cased, repeated values get 400 | 2 |
