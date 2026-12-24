# Filter the list page by person (issue-15) Implementation Plan

**Goal:** `GET /?personId=<id>` shows one person's leave requests, the list page has a form to choose a person or everybody, and a bad value gets a 404 or 400 page.

**Architecture:** The `GET /` route in `src/web/app.ts` reads `personId`, validates it with the existing `toId` and `store.getPerson`, and hands the chosen person to the views in `src/web/views.ts`. No store, schema or JSON API change. No client script.

**Tech stack:** TypeScript, `node:http`, `node:sqlite`, vitest.

**Spec:** `zforge-evidence/issue-15/spec.md`

## Global constraints

- Commands: only `npm test`, `npm run build`, `npm ci` (run `npm ci` first if `node_modules` is missing).
- Changes are limited to `src/web/app.ts`, `src/web/views.ts`, `test/app.test.ts` and `README.md`.
- Everything from data or the query that reaches HTML goes through `escapeHtml`.
- Interface text is English. `GET /api/requests` does not change.
- Test row assertions use `<td>Name</td>`, because every name also appears in the selects.

## Review focus

- `toId` accepts any digit string, however long: a huge id must end as 404, not 500 (Task 4 tests it).
- A rejected value must never reach the 400 page.
- The header's "Acting as" selection must not follow the filter.

## Acceptance criteria map

| Criterion | Task |
|---|---|
| 1, 2, 8, 9 | 1 |
| 3, 4 | 2 |
| 7 | 3 |
| 5, 6, 10 | 4 |
| README route table, build | 5 |

## Task 1: Filter the list by `personId`

**Files:** modify `test/app.test.ts`, `src/web/app.ts`.

- [ ] **Step 1: Write the failing tests.** In `test/app.test.ts`, add after the `describe('pages', ...)` block:

```ts
describe('the list filtered by person', () => {
  const addTwo = () => {
    store.addRequest({ personId: 1, ...week });
    store.addRequest({ personId: 2, ...week });
  };

  it('lists the requests of that person only', async () => {
    addTwo();
    const response = await request('/?personId=2');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<td>Ben Okafor</td>');
    expect(html).not.toContain('<td>Asha Verma</td>');
  });

  it.each(['/', '/?personId='])('lists everybody on %s', async (path) => {
    addTwo();
    const response = await request(path);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<td>Asha Verma</td>');
    expect(html).toContain('<td>Ben Okafor</td>');
  });

  it('does not change who the reader acts as', async () => {
    const response = await request('/?personId=2', { headers: { cookie: 'act_as=3' } });
    expect(response.headers.get('set-cookie')).toBeNull();
    const html = await response.text();
    expect(html).toContain('<option value="3" selected>Carla Mendes (employee)</option>');
    expect(html).not.toContain('<option value="2" selected>Ben Okafor (employee)</option>');
  });

  it('takes the first of a repeated personId and ignores other parameters', async () => {
    addTwo();
    const html = await (await request('/?other=1&personId=2&personId=1')).text();
    expect(html).toContain('<td>Ben Okafor</td>');
    expect(html).not.toContain('<td>Asha Verma</td>');
  });
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL in "lists the requests of that person only" and "takes the first of a repeated personId..." (the page still contains `<td>Asha Verma</td>`). The other new tests already pass and guard existing behavior.

- [ ] **Step 3: Implement.** In `src/web/app.ts`, replace the `case 'GET /':` clause with:

```ts
    case 'GET /': {
      const wanted = new URLSearchParams(query.join('?')).get('personId');
      const person = wanted ? store.getPerson(toId(wanted)) : undefined;
      const requests = store.listRequests(person ? { personId: person.id } : {});
      return sendHtml(res, 200, requestListPage(requests, store.listPeople(), currentPersonId(req, store)));
    }
```

- [ ] **Step 4:** Run `npm test`. Expected: PASS. Run `npm run build`. Expected: passes.

- [ ] **Step 5: Commit:** `git add test/app.test.ts src/web/app.ts` then `git commit -m "Filter the list page by personId (#15)"`.

## Task 2: The filter form

**Files:** modify `test/app.test.ts`, `src/web/views.ts`, `src/web/app.ts`.

**Produces:** `requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number, filtered?: Person): string` and the file-local `filterForm(people: Person[], filteredId?: number): string`.

- [ ] **Step 1: Write the failing tests.** In `test/app.test.ts`, add below `const week = ...`:

```ts
const filterOptions = (html: string) => /<select id="filter-person" name="personId">(.*?)<\/select>/s.exec(html)?.[1];
```

and add inside `describe('the list filtered by person', ...)`:

```ts
  it('has a form to choose one person or everybody', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('<form class="picker" method="get" action="/">');
    expect(html).toContain('<label for="filter-person">Show requests of</label>');
    expect(html).toContain('<button type="submit">Show</button>');
    const options = filterOptions(html);
    expect(options).toMatch(/^<option value="">Everybody<\/option>/);
    for (const person of store.listPeople()) {
      expect(options).toContain(`<option value="${person.id}">${person.name}</option>`);
    }
    expect(options).not.toContain('selected');
  });

  it('selects the person being filtered on', async () => {
    const options = filterOptions(await (await request('/?personId=2')).text());
    expect(options).toContain('<option value="2" selected>Ben Okafor</option>');
    expect(options?.match(/selected/g)).toHaveLength(1);
  });
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL in both new tests (there is no `filter-person` select).

- [ ] **Step 3: Implement.** In `src/web/views.ts`, add above `requestListPage`:

```ts
function filterForm(people: Person[], filteredId?: number): string {
  const options = people
    .map((person) => {
      const selected = person.id === filteredId ? ' selected' : '';
      return `<option value="${person.id}"${selected}>${escapeHtml(person.name)}</option>`;
    })
    .join('');
  return `<form class="picker" method="get" action="/">
<label for="filter-person">Show requests of</label>
<select id="filter-person" name="personId"><option value="">Everybody</option>${options}</select>
<button type="submit">Show</button>
</form>`;
}
```

Change the signature of `requestListPage` to:

```ts
export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  filtered?: Person,
): string {
```

and replace its last line with:

```ts
  return page('Leave requests', `${filterForm(people, filtered?.id)}\n${body}`, people, currentPersonId);
```

In `src/web/app.ts`, in `case 'GET /':`, replace the `return` line with:

```ts
      return sendHtml(res, 200, requestListPage(requests, store.listPeople(), currentPersonId(req, store), person));
```

- [ ] **Step 4:** Run `npm test`. Expected: PASS. Run `npm run build`. Expected: passes.

- [ ] **Step 5: Commit:** `git add test/app.test.ts src/web/views.ts src/web/app.ts` then `git commit -m "Add the person filter form to the list page (#15)"`.

## Task 3: Name the person who has no requests

**Files:** modify `test/app.test.ts`, `src/web/views.ts`.

- [ ] **Step 1: Write the failing test** inside `describe('the list filtered by person', ...)`:

```ts
  it('says by name that the person has no requests', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    store.addRequest({ personId: 1, ...week });
    const html = await (await request('/?personId=7')).text();
    expect(html).toContain('<p>&lt;script&gt;alert(1)&lt;/script&gt; has no leave requests.</p>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('No leave requests yet.');
  });
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL (the page says "No leave requests yet.").

- [ ] **Step 3: Implement.** In `requestListPage` in `src/web/views.ts`, add before `const body =`:

```ts
  const none = filtered ? `${escapeHtml(filtered.name)} has no leave requests.` : 'No leave requests yet.';
```

and replace `? '<p>No leave requests yet.</p>'` with:

```ts
      ? `<p>${none}</p>`
```

- [ ] **Step 4:** Run `npm test`. Expected: PASS. Run `npm run build`. Expected: passes.

- [ ] **Step 5: Commit:** `git add test/app.test.ts src/web/views.ts` then `git commit -m "Say who has no leave requests on the filtered list (#15)"`.

## Task 4: Error pages for an unknown person and a bad value

**Files:** modify `test/app.test.ts`, `src/web/views.ts`, `src/web/app.ts`.

**Produces:** `filterErrorPage(message: string, people: Person[], currentPersonId: number): string`.

- [ ] **Step 1: Write the failing tests** inside `describe('the list filtered by person', ...)`:

```ts
  const expectErrorPage = (html: string, message: string) => {
    expect(html).toContain(`<p class="error" role="alert">${message}</p>`);
    expect(filterOptions(html)).toContain('<option value="">Everybody</option>');
    expect(filterOptions(html)).not.toContain('selected');
    expect(html).not.toContain('<table>');
    expect(html).not.toContain('leave requests');
  };

  it.each(['99', '9'.repeat(400)])('answers 404 for the unknown person %s', async (personId) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/?personId=${personId}`);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expectErrorPage(await response.text(), `No person has the id ${personId}`);
  });

  it.each(['abc', '-1', '0', '1.5', '%202', '2%20', '+'])('answers 400 for personId %s', async (personId) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/?personId=${personId}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expectErrorPage(await response.text(), 'personId must be a positive whole number');
  });

  it('does not echo the rejected value', async () => {
    const response = await request('/?personId=zzz%3Cb%3E');
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain('zzz');
  });
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, the new tests get status 200.

- [ ] **Step 3: Implement.** In `src/web/views.ts`, add after `requestListPage`:

```ts
/** The list page for a filter that cannot be applied: the message and the form, no list. */
export function filterErrorPage(message: string, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">${escapeHtml(message)}</p>\n${filterForm(people)}`;
  return page('Leave requests', body, people, currentPersonId);
}
```

In `src/web/app.ts`, change the views import to:

```ts
import { filterErrorPage, newRequestPage, requestListPage } from './views.js';
```

and replace the whole `case 'GET /':` clause with:

```ts
    case 'GET /': {
      const wanted = new URLSearchParams(query.join('?')).get('personId');
      const people = store.listPeople();
      const actingAs = currentPersonId(req, store);
      // An empty value is the form's "Everybody".
      if (!wanted) return sendHtml(res, 200, requestListPage(store.listRequests(), people, actingAs));
      const personId = toId(wanted);
      if (Number.isNaN(personId)) {
        return sendHtml(res, 400, filterErrorPage('personId must be a positive whole number', people, actingAs));
      }
      const person = store.getPerson(personId);
      if (!person) return sendHtml(res, 404, filterErrorPage(`No person has the id ${wanted}`, people, actingAs));
      const requests = store.listRequests({ personId });
      return sendHtml(res, 200, requestListPage(requests, people, actingAs, person));
    }
```

- [ ] **Step 4:** Run `npm test`. Expected: PASS. Run `npm run build`. Expected: passes.

- [ ] **Step 5: Commit:** `git add test/app.test.ts src/web/views.ts src/web/app.ts` then `git commit -m "Answer 404 and 400 pages for a bad list filter (#15)"`.

## Task 5: README route table

**Files:** modify `README.md`. Documentation only, so there is no failing test.

- [ ] **Step 1:** In the "Pages and API" table, replace the `GET /` row with:

```
| `GET /?personId=` | list of requests, all or one person's |
```

- [ ] **Step 2:** Run `npm test`. Expected: PASS. Run `npm run build`. Expected: passes.

- [ ] **Step 3: Commit:** `git add README.md` then `git commit -m "Document the list page filter (#15)"`.
