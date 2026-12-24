# Plan: Keep the filter when sorting the list (issue-50, #50)

Spec: `zforge-evidence/issue-50/spec.md`. Tier: medium.

The sort links already keep the person. The only code change is that the two filter error pages keep the sort order in the filter form. The rest is test coverage for behaviour that already works.

Commands used: `npm test` and `npm run build`. If dependencies are missing, run `npm ci` first. No database, migration or dependency change.

## Task 1: the filter error pages keep the sort order (criteria 3, 4, 5, 6)

Files: `test/app.test.ts`, `src/web/views.ts`, `src/web/app.ts`.

### 1.1 Write the failing tests

In `test/app.test.ts`, inside `describe('the list filtered by person', ...)`, directly after the test `it('does not echo the rejected value', ...)`, add:

```ts
  const errorCases = [
    ['abc', 400, 'personId must be a positive whole number'],
    ['99', 404, 'No person has the id 99'],
  ] as const;

  describe.each(errorCases)('the error page for personId %s', (personId, status, message) => {
    const errorPage = async (query: string) => {
      const response = await request(`/?personId=${personId}${query}`);
      expect(response.status).toBe(status);
      const html = await response.text();
      expectErrorPage(html, message);
      return html;
    };

    it.each(['name', 'days'])('keeps the order %s in the filter form', async (sort) => {
      expect(await errorPage(`&sort=${sort}`)).toContain(`<input type="hidden" name="sort" value="${sort}">`);
    });

    it.each(['', '&sort=start'])('has no sort field with the query %j', async (query) => {
      expect(await errorPage(query)).not.toContain('name="sort"');
    });

    it('still refuses an unknown sort order', async () => {
      const response = await request(`/?personId=${personId}&sort=status`);
      expect(response.status).toBe(400);
      expect(await response.text()).toBe('Unknown sort order');
    });
  });
```

### 1.2 Run

`npm test`

Expected: fails. Exactly four new tests fail (`keeps the order name` and `keeps the order days`, for `abc` and for `99`) because the hidden field is missing. All other tests pass.

### 1.3 Implement

In `src/web/views.ts`, replace `filterErrorPage` with:

```ts
/** The list page for a filter that cannot be applied: the message and the form, no list. */
export function filterErrorPage(message: string, people: Person[], currentPersonId: number, sort: SortKey): string {
  const body = `<p class="error" role="alert">${escapeHtml(message)}</p>\n${filterForm(people, sort)}`;
  return page('Leave requests', body, people, currentPersonId);
}
```

In `src/web/app.ts`, in the `GET /` case, pass `sort` in both calls:

```ts
      if (Number.isNaN(personId)) {
        return sendHtml(res, 400, filterErrorPage('personId must be a positive whole number', people, actingAs, sort));
      }
      const filtered = people.find((person) => person.id === personId);
      if (wanted !== undefined && !filtered) {
        return sendHtml(res, 404, filterErrorPage(`No person has the id ${wanted}`, people, actingAs, sort));
      }
```

`sort` has already passed `isSortKey` at this point, so only `start`, `name` or `days` can reach the page.

### 1.4 Run

`npm test` - expected: passes.

`npm run build` - expected: passes.

Commit: `fix: keep the sort order on the filter error pages (#50)`

## Task 2: cover the behaviour that already works (criteria 1, 2)

Files: `test/app.test.ts`.

These tests describe existing behaviour, so they pass as soon as they are written. No production code changes. If one fails, stop and report it: the spec's description of the current behaviour would be wrong.

### 2.1 Write the tests

In `test/app.test.ts`, inside `describe('the list filtered by person', ...)`, replace the test `it('keeps the person when the order changes, and the order when the person changes', ...)` with:

```ts
  it('keeps the person when the order changes, and the order when the person changes', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/?sort=days&personId=2')).text();
    expect(html).toContain('<a href="/?sort=name&amp;personId=2">Name</a>');
    expect(html).toContain('<a href="/?sort=start&amp;personId=2">Dates</a>');
    expect(html).toContain('<a href="/?sort=days&amp;personId=2">Days</a>');
    expect(html).toContain('<input type="hidden" name="sort" value="days">');
  });

  it.each(['name', 'days'])('keeps the order %s in the filter form of the list', async (sort) => {
    expect(await listPage(`/?sort=${sort}`)).toContain(`<input type="hidden" name="sort" value="${sort}">`);
  });

  it.each(['/', '/?sort=start'])('has no sort field in the filter form on %s', async (path) => {
    expect(await listPage(path)).not.toContain('name="sort"');
  });
```

`listPage` is the existing helper near the top of the file; it also checks for status 200.

### 2.2 Run

`npm test` - expected: passes.

`npm run build` - expected: passes.

Commit: `test: cover the filter and order kept by sort links and the filter form (#50)`

## Criteria to tasks

| Criterion | Covered by |
| --- | --- |
| 1. Sort links carry `personId` | Task 2 |
| 2. List filter form keeps `name` or `days`, none for `start` or absent | Task 2 |
| 3. 400 error page keeps the order | Task 1 |
| 4. 404 error page keeps the order | Task 1 |
| 5. No `sort` field on error pages for `start` or absent | Task 1 |
| 6. Unknown sort order still 400 | Task 1, and the existing test `refuses %s, with or without requests` |

## Out of scope

Saving a choice, the "act as" picker and request decisions (both redirect to `/`), sort links, page links, status codes, messages, CSV and API.
