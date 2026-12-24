# Plan: show the list in pages of 50 (issue-33)

Spec: `zforge-evidence/issue-33/spec.md`. Tier: medium.

**Goal.** `GET /` shows at most 50 requests, with previous and next links that use `?page=`. The API is unchanged.

**Architecture.** The store counts the requests and reads one slice with bound `LIMIT` and `OFFSET`. The route reads `page`, works out the last page and only queries when the page is not after it, so a huge number never reaches SQLite. The view renders the rows and the paging links.

**Commands.** Only `npm test` and `npm run build` (`npm ci` if `node_modules` is missing). No schema change, setting or dependency. Every task ends with both passing.

## Task 1: count the requests and read one slice

Files: `src/db/store.ts`, `test/store.test.ts`.

1. Failing test. Add inside `describe('LeaveStore', ...)` in `test/store.test.ts`:

```ts
  it('counts the requests and reads one slice, by start date and then id', () => {
    const store = newStore();
    expect(store.countRequests()).toBe(0);
    const late = store.addRequest({ personId: 1, startDate: '2027-03-01', endDate: '2027-03-01' });
    const first = store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-01' });
    const second = store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-01' });
    expect(store.countRequests()).toBe(3);
    expect(store.listRequestsSlice(2, 0)).toEqual([first, second]);
    expect(store.listRequestsSlice(2, 2)).toEqual([late]);
    expect(store.listRequestsSlice(2, 4)).toEqual([]);
  });
```

2. Run `npm test`. Expected: the new test fails (`store.countRequests is not a function`), the others pass.
3. Implement in `src/db/store.ts`. Add below `SELECT_REQUESTS`:

```ts
const REQUEST_ORDER = 'ORDER BY r.start_date, r.id';
```

In `listRequests`, delete `const order = ...` and use `REQUEST_ORDER` in both queries. Add after `listRequests`:

```ts
  countRequests(): number {
    return Number(this.db.prepare('SELECT COUNT(*) AS count FROM leave_requests').get()!.count);
  }

  listRequestsSlice(limit: number, offset: number): LeaveRequest[] {
    return this.db
      .prepare(`${SELECT_REQUESTS} ${REQUEST_ORDER} LIMIT ? OFFSET ?`)
      .all(limit, offset)
      .map(toRequest);
  }
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Count leave requests and read them in slices`

## Task 2: refuse a bad page number (acceptance criterion 5)

Files: `src/web/app.ts`, `test/app.test.ts`.

1. Failing tests. Add at the end of `describe('pages', ...)` in `test/app.test.ts`:

```ts
  it.each(['0', '-1', 'abc', '1.5', '', '01', '+1', '%201', '1e3'])('answers 400 to page %j', async (value) => {
    const response = await request(`/?page=${value}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('page must be a positive whole number');
  });

  it('takes the first page value and ignores other parameters', async () => {
    expect((await request('/?page=1&page=abc&other=x')).status).toBe(200);
    expect((await request('/?page=abc&page=1')).status).toBe(400);
  });
```

2. Run `npm test`. Expected: the nine 400 cases and the second test fail with status 200.
3. Implement in `src/web/app.ts`. Replace the `case 'GET /':` block with:

```ts
    case 'GET /': {
      const wanted = new URLSearchParams(query.join('?')).get('page');
      const pageNumber = wanted === null ? 1 : toId(wanted);
      if (Number.isNaN(pageNumber)) return sendText(res, 400, 'page must be a positive whole number');
      return sendHtml(res, 200, requestListPage(store.listRequests(), store.listPeople(), currentPersonId(req, store)));
    }
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Refuse a bad page number on the list page`

## Task 3: show 50 requests per page, with links (acceptance criteria 1 to 4)

Files: `src/web/views.ts`, `src/web/app.ts`, `test/app.test.ts`.

1. Failing tests. In `test/app.test.ts`, add below `const week = ...`:

```ts
/** The date of the Monday that is `weeks` weeks after 2027-01-04. */
const monday = (weeks: number) => new Date(Date.UTC(2027, 0, 4 + 7 * weeks)).toISOString().slice(0, 10);

/** Adds one request on each of the first `count` Mondays, latest first, so that id order is not date order. */
function addRequests(count: number) {
  for (let i = count - 1; i >= 0; i--) store.addRequest({ personId: 1, startDate: monday(i), endDate: monday(i) });
}

const mondays = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => monday(from + i));

const rows = (html: string) =>
  [...html.matchAll(/<tr>\n<td>(.*?)<\/td>\n<td><span class="date">(.*?)<\/span>/g)].map((match) => ({
    name: match[1],
    start: match[2],
  }));

const pageLinks = (html: string) =>
  [...html.matchAll(/<a href="\/\?page=(\d+)">(.*?)<\/a>/g)].map((match) => `${match[2]} ${match[1]}`);

const listPage = async (path: string) => {
  const response = await request(path);
  expect(response.status).toBe(200);
  return response.text();
};
```

Add at the end of the file:

```ts
describe('paging', () => {
  it('says there are no requests, without links', async () => {
    const html = await listPage('/');
    expect(html).toContain('No leave requests yet.');
    expect(html).not.toContain('<nav aria-label="Pages">');
  });

  it('shows 50 requests on one page, without links', async () => {
    addRequests(50);
    const html = await listPage('/');
    expect(rows(html).map((row) => row.start)).toEqual(mondays(0, 50));
    expect(html).not.toContain('<nav aria-label="Pages">');
  });

  it('puts the 51st request on page 2', async () => {
    addRequests(51);
    const first = await listPage('/');
    expect(rows(first).map((row) => row.start)).toEqual(mondays(0, 50));
    expect(pageLinks(first)).toEqual(['Next page 2']);
    expect(await listPage('/?page=1')).toBe(first);
    const second = await listPage('/?page=2');
    expect(rows(second).map((row) => row.start)).toEqual(mondays(50, 51));
    expect(pageLinks(second)).toEqual(['Previous page 1']);
  });

  it('links both ways from a middle page and shows every request once', async () => {
    addRequests(101);
    const pages = [await listPage('/?page=1'), await listPage('/?page=2'), await listPage('/?page=3')];
    expect(pages.flatMap((html) => rows(html).map((row) => row.start))).toEqual(mondays(0, 101));
    expect(pages.map(pageLinks)).toEqual([['Next page 2'], ['Previous page 1', 'Next page 3'], ['Previous page 2']]);
    expect(pages[1]).toContain('<nav aria-label="Pages">');
  });

  it('keeps id order for one start date across a page boundary', async () => {
    addRequests(49);
    const sameDay = { startDate: monday(49), endDate: monday(49) };
    store.addRequest({ personId: 2, ...sameDay });
    store.addRequest({ personId: 3, ...sameDay });
    expect(rows(await listPage('/'))[49]).toEqual({ name: store.getPerson(2)!.name, start: monday(49) });
    expect(rows(await listPage('/?page=2'))).toEqual([{ name: store.getPerson(3)!.name, start: monday(49) }]);
  });
});
```

2. Run `npm test`. Expected: the tests with 51, 101 and 49 plus 2 requests fail (all rows are on every page).
3. Implement.

In `src/web/views.ts`, replace the signature and add the helpers above `requestListPage`:

```ts
export const PAGE_SIZE = 50;

const pageLink = (to: number, text: string) => `<a href="/?page=${to}">${text}</a>`;

const pagingNav = (links: string[]) =>
  links.length === 0 ? '' : `\n<nav aria-label="Pages">${links.join(' ')}</nav>`;

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  { pageNumber, lastPage }: { pageNumber: number; lastPage: number },
): string {
```

(The name `page` is taken by the imported layout function, hence `pageNumber`.) Keep the `rows` and `body` code, and replace the last line of the function with:

```ts
  const links: string[] = [];
  if (pageNumber > 1) links.push(pageLink(pageNumber - 1, 'Previous page'));
  if (pageNumber < lastPage) links.push(pageLink(pageNumber + 1, 'Next page'));
  return page('Leave requests', body + pagingNav(links), people, currentPersonId);
```

In `src/web/app.ts`, change the views import to `import { newRequestPage, PAGE_SIZE, requestListPage } from './views.js';` and replace the `return` line of `case 'GET /':` with:

```ts
      const lastPage = Math.max(1, Math.ceil(store.countRequests() / PAGE_SIZE));
      // A page after the last one is not queried: its offset may be too large for SQLite.
      const requests =
        pageNumber > lastPage ? [] : store.listRequestsSlice(PAGE_SIZE, (pageNumber - 1) * PAGE_SIZE);
      const paging = { pageNumber, lastPage };
      return sendHtml(res, 200, requestListPage(requests, store.listPeople(), currentPersonId(req, store), paging));
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Show the list in pages of 50`

## Task 4: a page after the last one (acceptance criterion 6)

Files: `src/web/views.ts`, `test/app.test.ts`.

1. Failing tests. Add inside `describe('paging', ...)`:

```ts
  it.each([
    [0, '2', 1],
    [3, '2', 1],
    [51, '3', 2],
    [51, '9'.repeat(30), 2],
    [51, '9'.repeat(400), 2],
  ])('with %i requests, shows page %s as empty with a link back', async (count, value, lastPage) => {
    addRequests(count);
    const html = await listPage(`/?page=${value}`);
    expect(html).toContain('There are no requests on this page.');
    expect(html).not.toContain('No leave requests yet.');
    expect(html).not.toContain('<table>');
    expect(pageLinks(html)).toEqual([`Back to the last page ${lastPage}`]);
  });
```

2. Run `npm test`. Expected: the five cases fail (the text is "No leave requests yet.").
3. Implement in `src/web/views.ts`. In `requestListPage`, directly before `const links: string[] = [];`, add:

```ts
  if (pageNumber > lastPage) {
    const back = pagingNav([pageLink(lastPage, 'Back to the last page')]);
    return page('Leave requests', `<p>There are no requests on this page.</p>${back}`, people, currentPersonId);
  }
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Link back from a page after the last one`

## Task 5: keep the API whole and document `?page=` (acceptance criterion 7)

Files: `test/app.test.ts`, `README.md`.

1. Test. Add inside `describe('API', ...)`. It guards existing behaviour, so it passes at once (no failing step is possible without breaking the API):

```ts
  it('lists more than 50 requests, all or for one person', async () => {
    for (let i = 0; i < 51; i++) store.addRequest({ personId: 1, ...week });
    for (const path of ['/api/requests', '/api/requests?personId=1']) {
      expect(await (await request(path)).json()).toHaveLength(51);
    }
  });
```

2. Run `npm test`: passes.
3. In `README.md`, replace the row `| `GET /` | list of requests |` with:

```
| `GET /?page=` | list of requests, 50 per page (no `page` means page 1) |
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Document paging and test that the API returns all requests`

## Acceptance criteria to tasks

| Criterion | Tasks |
|---|---|
| 1. First 50 by start date, then id | 1, 3 |
| 2. Every request on exactly one page | 1, 3 |
| 3. Next link, none on the last page | 3 |
| 4. Previous link, none on page 1 | 3 |
| 5. Bad page gets 400 | 2 |
| 6. After the last page: 200, empty, link back | 3 (no offset query), 4 |
| 7. API returns all | 5 |
