# Plan: assert the page titles (issue-41, #41)

The base branch already renders the required titles (`newRequestPage` in `src/web/views.ts` passes `'New request'`; `page` in `src/web/html.ts` appends ` - Leave planner`). The change is regression tests in `test/app.test.ts` only. No file under `src/` is changed in any commit.

Because the behaviour already exists, each new test is expected to pass on first run. To show that it can fail, each task breaks the title in `src/web/views.ts` for one run and then restores it before committing.

Commands: only `npm test` and `npm run build` (run `npm ci` first if `node_modules` is missing). zforge handles pushing as the run prompt says.

## Task 1: title of the new request page and its error state (criteria 1, 2)

Files: `test/app.test.ts` (changed), `src/web/views.ts` (temporary edit, restored).

1. Write the tests. In `describe('pages', ...)`, after the test `shows a form with a label on every field`, add:

```ts
  it('titles the new request page', async () => {
    const response = await request('/requests/new');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>New request - Leave planner</title>');
  });

  it('keeps the title when the form is shown again with an error', async () => {
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('<title>New request - Leave planner</title>');
  });
```

2. See them fail: in `newRequestPage` in `src/web/views.ts`, change `page('New request', body, people, currentPersonId)` to `page('Wrong', body, people, currentPersonId)`. Run `npm test`. Expected: it fails, and the two new tests are the failures.
3. Restore the line to `page('New request', body, people, currentPersonId)`. No other production edit is needed.
4. Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.
5. Confirm with `git status` that `src/web/views.ts` is not modified.
6. Commit `test/app.test.ts`: `test: assert the title of the new request page (issue-41)`.

If a new test fails in step 4, the spec's finding is wrong: fix the title passed by `newRequestPage` in `src/web/views.ts` so the test passes, and include that file in the commit.

## Task 2: title of the list page stays as it is (criteria 3, 4)

Files: `test/app.test.ts` (changed), `src/web/views.ts` (temporary edit, restored).

1. Write the test. In `describe('pages', ...)`, after the tests from Task 1, add:

```ts
  it('titles the list page', async () => {
    const response = await request('/');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>Leave requests - Leave planner</title>');
  });
```

2. See it fail: in `requestListPage` in `src/web/views.ts`, change `page('Leave requests', body, people, currentPersonId)` to `page('Wrong', body, people, currentPersonId)`. Run `npm test`. Expected: it fails, and `titles the list page` is the failure.
3. Restore the line to `page('Leave requests', body, people, currentPersonId)`.
4. Run `npm test`. Expected: passes, including the three title tests. Run `npm run build`. Expected: passes.
5. Confirm with `git status` that `src/web/views.ts` is not modified.
6. Commit `test/app.test.ts`: `test: assert the title of the list page (issue-41)`.

## Criteria coverage

| Criterion | Where |
| --- | --- |
| 1: `GET /requests/new` title | Task 1, first test |
| 2: title on the 400 form page | Task 1, second test |
| 3: `GET /` title | Task 2 |
| 4: `npm test` and `npm run build` pass with the three titles asserted | step 4 of both tasks |
