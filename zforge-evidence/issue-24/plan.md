# Plan: a page for each person (issue-24, #24)

Spec: `zforge-evidence/issue-24/spec.md`. Tier: medium.

Commands used: `npm test` and `npm run build` only. `npm ci` has no new dependency to install. No migration, no SQL change, no API change.

## Criteria to tasks

| Criterion | Task |
|---|---|
| 1, 2, 3, 4 | 1 |
| 5 | 3 |
| 6 | 2 |
| 7 | 1 (title and heading), 3 (list link) |
| 8 | 1 |
| 9 | 2 |
| Long name wraps, README route table | 4 |

## Task 1: the person page

Files: `test/app.test.ts`, `src/web/views.ts`, `src/web/app.ts`.

### Failing tests first

Add to `test/app.test.ts`, after the `pages` block:

```ts
describe('person page', () => {
  const add = (personId: number, startDate: string, endDate = startDate) =>
    store.addRequest({ personId, startDate, endDate });
  const dates = (html: string) =>
    [...html.matchAll(/<span class="date">([^<]*)<\/span> to <span class="date">([^<]*)<\/span>/g)].map(
      (match) => `${match[1]} ${match[2]}`,
    );

  it("shows the name, the role and only that person's requests, newest start date first", async () => {
    add(2, '2027-02-01');
    add(2, '2027-01-04', '2027-01-08');
    add(3, '2027-04-05');
    add(2, '2027-02-01', '2027-02-03');
    add(2, '2027-03-01', '2027-03-02');
    const response = await request('/people/2?from=list');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    expect(html).toContain('<h1>Ben Okafor</h1>');
    expect(html).toContain('<p>Role: employee</p>');
    expect(html).toContain('<th>Dates</th><th>Days</th><th>Status</th>');
    expect(html).not.toContain('<th>Name</th>');
    expect(dates(html)).toEqual([
      '2027-03-01 2027-03-02',
      '2027-02-01 2027-02-03',
      '2027-02-01 2027-02-01',
      '2027-01-04 2027-01-08',
    ]);
    expect(html).toContain('<td>5</td>\n<td>pending</td>');
  });

  it("shows a manager's role and says when there are no requests", async () => {
    const response = await request('/people/6');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<p>Role: manager</p>');
    expect(html).toContain('No leave requests yet.');
    expect(html).not.toContain('<table>');
  });

  it('keeps showing who is acted as in the picker', async () => {
    const html = await (await request('/people/2', { headers: { cookie: 'act_as=3' } })).text();
    expect(html).toContain('<option value="3" selected>');
  });

  it('shows a name holding HTML as text in the title and heading', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    const html = await (await request('/people/7')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<title>&lt;script&gt;alert(1)&lt;/script&gt; - Leave planner</title>');
    expect(html).toContain('<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>');
  });

  it('leaves the order of the list and the API as it was', async () => {
    add(2, '2027-02-01');
    add(2, '2027-01-04');
    add(2, '2027-02-01', '2027-02-03');
    await request('/people/2');
    const oldestFirst = ['2027-01-04 2027-01-04', '2027-02-01 2027-02-01', '2027-02-01 2027-02-03'];
    expect(dates(await (await request('/')).text())).toEqual(oldestFirst);
    const json = (await (await request('/api/requests')).json()) as { startDate: string; endDate: string }[];
    expect(json.map((item) => `${item.startDate} ${item.endDate}`)).toEqual(oldestFirst);
  });
});
```

Run `npm test`. Expected: fails, the first four new tests get the 404 (the order test already passes; it guards criterion 8).

### Implementation

In `src/web/views.ts`, add after `requestListPage`:

```ts
/** One person's leave. The requests come oldest first, as the store lists them, and are shown newest first. */
export function personPage(
  person: Person,
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
): string {
  const rows = [...requests]
    .reverse()
    .map(
      (request) => `<tr>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const list =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page(person.name, `<p>Role: ${escapeHtml(person.role)}</p>\n${list}`, people, currentPersonId);
}
```

`page()` escapes the title and heading, so `person.name` is passed as it is.

In `src/web/app.ts`, import `personPage` (`import { newRequestPage, personPage, requestListPage } from './views.js';`) and replace the `default` case with:

```ts
    default: {
      const segment = req.method === 'GET' ? /^\/people\/([^/]+)$/.exec(path)?.[1] : undefined;
      const person = segment === undefined ? undefined : store.getPerson(toId(segment));
      if (!person) return sendText(res, 404, 'Not found');
      const requests = store.listRequests({ personId: person.id });
      return sendHtml(res, 200, personPage(person, requests, store.listPeople(), currentPersonId(req, store)));
    }
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Add a page for each person`

## Task 2: the 404 page for an unknown person

Files: `test/app.test.ts`, `src/web/views.ts`, `src/web/app.ts`.

### Failing tests first

Add inside `describe('person page', ...)`:

```ts
  it.each(['99', 'abc', '0', '01', '1.5'])('answers a 404 page to /people/%s', async (segment) => {
    const response = await request(`/people/${segment}`);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    expect(html).toContain('<h1>Person not found</h1>');
    expect(html).toContain('<a href="/">Back to the list</a>');
    expect(html).toContain('Acting as');
  });

  it('does not repeat the requested path on the 404 page', async () => {
    const html = await (await request('/people/nobody-here')).text();
    expect(html).not.toContain('nobody-here');
  });

  it.each([
    ['GET', '/people'],
    ['GET', '/people/'],
    ['GET', '/people/1/'],
    ['GET', '/people/1/x'],
    ['POST', '/people/1'],
  ])('answers the plain 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('Not found');
  });
```

Run `npm test`. Expected: the five `answers a 404 page` cases fail (plain text); the others pass.

### Implementation

In `src/web/views.ts`, add after `personPage`:

```ts
export function personNotFoundPage(people: Person[], currentPersonId: number): string {
  return page('Person not found', '<p><a href="/">Back to the list</a></p>', people, currentPersonId);
}
```

In `src/web/app.ts`, import `personNotFoundPage` (`import { newRequestPage, personNotFoundPage, personPage, requestListPage } from './views.js';`) and make the `default` case:

```ts
    default: {
      const segment = req.method === 'GET' ? /^\/people\/([^/]+)$/.exec(path)?.[1] : undefined;
      if (segment === undefined) return sendText(res, 404, 'Not found');
      const person = store.getPerson(toId(segment));
      const people = store.listPeople();
      const actingAs = currentPersonId(req, store);
      if (!person) return sendHtml(res, 404, personNotFoundPage(people, actingAs));
      const requests = store.listRequests({ personId: person.id });
      return sendHtml(res, 200, personPage(person, requests, people, actingAs));
    }
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Answer an unknown person with a 404 page`

## Task 3: link the names on the list page

Files: `test/app.test.ts`, `src/web/views.ts`.

### Failing tests first

Add inside `describe('person page', ...)`:

```ts
  it('is linked from each name on the list', async () => {
    add(2, '2027-01-04');
    add(3, '2027-02-01');
    const html = await (await request('/')).text();
    expect(html).toContain('<td><a href="/people/2">Ben Okafor</a></td>');
    expect(html).toContain('<td><a href="/people/3">Carla Mendes</a></td>');
  });

  it('shows a name holding HTML as text inside the link on the list', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    add(7, '2027-01-04');
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<a href="/people/7">&lt;script&gt;alert(1)&lt;/script&gt;</a>');
  });
```

Run `npm test`. Expected: both fail, the names are plain text.

### Implementation

In `requestListPage` in `src/web/views.ts`, replace `<td>${escapeHtml(request.personName)}</td>` with:

```ts
<td><a href="/people/${escapeHtml(request.personId)}">${escapeHtml(request.personName)}</a></td>
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Link names on the list to the person page`

## Task 4: wrap long names and document the route

Files: `test/app.test.ts`, `src/web/html.ts`, `README.md`.

### Failing test first

Add inside `describe('person page', ...)`:

```ts
  it('lets a very long name wrap in the heading', async () => {
    const html = await (await request('/people/2')).text();
    expect(html).toContain('h1 { font-size: 1.4rem; overflow-wrap: anywhere; }');
  });
```

Run `npm test`. Expected: this test fails.

### Implementation

In `STYLES` in `src/web/html.ts`, replace `h1 { font-size: 1.4rem; }` with:

```css
  h1 { font-size: 1.4rem; overflow-wrap: anywhere; }
```

In the route table of `README.md`, add after the `GET /` row:

```markdown
| `GET /people/<id>` | one person's name, role and requests, newest start date first |
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Wrap long names in headings and document the person page`
