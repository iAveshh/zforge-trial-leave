# Plan: Say so when there are no requests yet (issue-30)

**Goal:** With no requests, the list page (`GET /`) keeps its sentence, shows no table, and links to the new request form right there.

**Architecture:** One static string in `requestListPage` (`src/web/views.ts`), covered by two HTTP tests in `test/app.test.ts`. No API, database, header or style change.

**Tech stack:** TypeScript, Vitest. Commands: `npm ci` (only if `node_modules` is missing), `npm test`, `npm run build`.

## Acceptance criteria to tasks

| Criterion (spec) | Task | Test |
| --- | --- | --- |
| 1. No requests: sentence, no table | 1 | `says there are no requests and links to the new request form` |
| 2. No requests: link to `/requests/new` in the main content | 1 | same test |
| 3. With requests: table, no sentence, no link in the main content | 1 | `shows the table and no empty-state text when there is a request` |

## Task 1: Link to the new request form from the empty list

**Files:**
- Modify: `test/app.test.ts` (a helper after the `week` constant; two tests inside `describe('pages', ...)`)
- Modify: `src/web/views.ts` (the empty-state string in `requestListPage`)

**Step 1: Write the tests**

In `test/app.test.ts`, add after `const week = ...`:

```ts
// The header also links to the form, so look only inside <main>.
const mainOf = (html: string) => /<main>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
```

Add inside `describe('pages', ...)`, after the test `lists requests with name, dates, days and status`:

```ts
  it('says there are no requests and links to the new request form', async () => {
    const response = await request('/');
    expect(response.status).toBe(200);
    const main = mainOf(await response.text());
    expect(main).toContain('<p>No leave requests yet. <a href="/requests/new">Add a new request</a>.</p>');
    expect(main).not.toContain('<table');
  });

  it('shows the table and no empty-state text when there is a request', async () => {
    store.addRequest({ personId: 2, ...week });
    const main = mainOf(await (await request('/')).text());
    expect(main).toContain('<table>');
    expect(main).not.toContain('No leave requests yet.');
    expect(main).not.toContain('href="/requests/new"');
  });
```

**Step 2: Run the tests and see the first one fail**

Run: `npm test`
Expected: FAIL, exactly one failing test, `says there are no requests and links to the new request form` (the main content holds `<p>No leave requests yet.</p>` with no link). The second new test passes already: it guards behavior that must not change.

**Step 3: Implement**

In `src/web/views.ts`, replace

```ts
      ? '<p>No leave requests yet.</p>'
```

with

```ts
      ? '<p>No leave requests yet. <a href="/requests/new">Add a new request</a>.</p>'
```

**Step 4: Run the tests and the build**

Run: `npm test`
Expected: PASS, all tests.

Run: `npm run build`
Expected: passes.

**Step 5: Commit**

```bash
git add test/app.test.ts src/web/views.ts
git commit -m "Link to the new request form when there are no requests (#30)"
```
