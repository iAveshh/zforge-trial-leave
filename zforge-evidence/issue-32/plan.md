# Plan: mark my own requests on the list page (issue-32)

Spec: `zforge-evidence/issue-32/spec.md`. Tier: medium.

Goal: on `GET /`, the rows of the person chosen with the `act_as` cookie show the word "you" after the name and have a different background. Without such a person nothing is marked.

Architecture: `src/web/app.ts` tells the chosen person (may be none) apart from the current person (falls back to the first). `src/web/views.ts` marks rows by person id. `src/web/html.ts` styles the mark. No new dependency, no migration, no change to the API, the header picker or the new-request page.

Project commands: `npm test`, `npm run build` (`npm ci` only if `node_modules` is missing). Run `npm test` and `npm run build` after each task.

## Task 1: mark the chosen person's rows

Files: `test/app.test.ts`, `src/web/app.ts`, `src/web/views.ts`. Covers acceptance criteria 1, 3, 4, 5 and 6.

### 1.1 Write the failing tests

In `test/app.test.ts`, add this import below the import of `escapeHtml`:

```ts
import { requestListPage } from '../src/web/views.js';
```

Then add this block after the closing `});` of `describe('pages', ...)`. The database does not allow two people with the same name (`people.name` is `UNIQUE`), so that part of criterion 3 is tested by rendering the page from hand-built requests.

```ts
describe('marking my own requests', () => {
  /** The table rows of the list page, without the heading row. */
  const rows = async (cookie: string) => {
    const html = await (await request('/', { headers: { cookie } })).text();
    const body = /<tbody>([\s\S]*)<\/tbody>/.exec(html)![1]!;
    return body.match(/<tr[^>]*>[\s\S]*?<\/tr>/g)!;
  };

  const marked = '<tr class="mine">\n<td>Ben Okafor <span class="you">you</span></td>';

  /** Two requests of person 2, one of person 3 and one of person 1. */
  const addRequests = () => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.addRequest({ personId: 3, startDate: '2027-01-05', endDate: '2027-01-05' });
    store.addRequest({ personId: 1, startDate: '2027-01-06', endDate: '2027-01-06' });
    store.addRequest({ personId: 2, startDate: '2027-01-07', endDate: '2027-01-07' });
  };

  it('marks every row of the chosen person and no other', async () => {
    addRequests();
    const [first, second, third, last] = await rows('act_as=2');
    for (const row of [first, last]) expect(row).toContain(marked);
    for (const row of [second, third]) {
      expect(row!.startsWith('<tr>')).toBe(true);
      expect(row).not.toContain('class="you"');
    }
  });

  it('matches by person id, not by name', () => {
    const own = store.addRequest({ personId: 2, ...week });
    const namesake = { ...own, id: own.id + 1, personId: 7 };
    const html = requestListPage([own, namesake], store.listPeople(), 2, 2);
    expect(html.match(/<tr class="mine">/g)).toHaveLength(1);
    expect(html.match(/<span class="you">/g)).toHaveLength(1);
  });

  it.each(['', 'act_as=99', 'act_as=abc'])('marks no row with the cookie %j', async (cookie) => {
    addRequests();
    store.addRequest({ personId: 1, ...week });
    for (const row of await rows(cookie)) {
      expect(row.startsWith('<tr>')).toBe(true);
      expect(row).not.toContain('class="you"');
    }
  });

  it('keeps the order of the rows', async () => {
    addRequests();
    const dates = async (cookie: string) =>
      (await rows(cookie)).map((row) => /<span class="date">([^<]*)<\/span>/.exec(row)![1]);
    const order = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
    expect(await dates('')).toEqual(order);
    expect(await dates('act_as=2')).toEqual(order);
  });
});
```

### 1.2 See it fail

Run `npm test`. Expected: it fails only in "marks every row of the chosen person and no other" and "matches by person id, not by name", because no row has `class="mine"`. The "marks no row" and "keeps the order" tests already pass: they guard behaviour that must stay.

### 1.3 Implement

In `src/web/app.ts`, replace the whole `currentPersonId` function and its comment with:

```ts
/** The person named by the act_as cookie, if that person exists. This is a demo sign-in, not security. */
function chosenPersonId(req: IncomingMessage, store: LeaveStore): number | undefined {
  const cookie = /(?:^|;\s*)act_as=(\d+)(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  return store.listPeople().find((person) => person.id === Number(cookie))?.id;
}

/** The chosen person, or else the first one. */
function currentPersonId(req: IncomingMessage, store: LeaveStore): number {
  return chosenPersonId(req, store) ?? store.listPeople()[0]!.id;
}
```

In the same file, replace the `GET /` case with:

```ts
    case 'GET /': {
      const page = requestListPage(
        store.listRequests(),
        store.listPeople(),
        currentPersonId(req, store),
        chosenPersonId(req, store),
      );
      return sendHtml(res, 200, page);
    }
```

In `src/web/views.ts`, replace the start of `requestListPage`, from its `export function` line up to and including the name cell, so that it reads:

```ts
export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  chosenPersonId: number | undefined,
): string {
  const rows = requests
    .map((request) => {
      const mine = request.personId === chosenPersonId;
      return `<tr${mine ? ' class="mine"' : ''}>
<td>${escapeHtml(request.personName)}${mine ? ' <span class="you">you</span>' : ''}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`;
    })
    .join('\n');
```

The rest of the function (`const body`, `return page(...)`) stays as it is.

### 1.4 Verify

Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.

Commit message: `Mark the chosen person's requests on the list page (#32)`

## Task 2: style the marked row

Files: `test/app.test.ts`, `src/web/html.ts`. Covers acceptance criterion 2.

### 2.1 Write the failing test

In `test/app.test.ts`, add inside `describe('marking my own requests', ...)`:

```ts
  it('gives marked rows their own background and keeps "you" in one piece', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('tr.mine { background: #e8f1fb; }');
    expect(html).toContain('.you { white-space: nowrap;');
  });
```

### 2.2 See it fail

Run `npm test`. Expected: only this new test fails, because the styles have no `tr.mine` rule.

### 2.3 Implement

In `src/web/html.ts`, in `STYLES`, add after the line `.date { white-space: nowrap; }`:

```css
  tr.mine { background: #e8f1fb; }
  .you { white-space: nowrap; font-size: 0.85em; font-weight: 600; }
```

The page background is `#fff` and the text `#1f2933`, so the light blue differs from the other rows and the text stays readable.

### 2.4 Verify

Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.

Commit message: `Give the chosen person's rows their own background (#32)`

## Acceptance criteria map

| Criterion | Task | Test |
| --- | --- | --- |
| 1 "you" after the name on every own row | 1 | marks every row of the chosen person and no other |
| 2 different background | 1 (class), 2 (style) | gives marked rows their own background |
| 3 others unmarked, same name too | 1 | marks every row of the chosen person and no other; matches by person id, not by name |
| 4 no cookie, nothing marked | 1 | marks no row with the cookie "" |
| 5 unknown person, nothing marked | 1 | marks no row with the cookie "act_as=99" and "act_as=abc" |
| 6 same order | 1 | keeps the order of the rows |
