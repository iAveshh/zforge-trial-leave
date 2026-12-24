# Plan: lower the longest period of one request (issue-53)

Spec: `zforge-evidence/issue-53/spec.md`. Tier: medium. Two tasks, in this order, each leaving the tree green.

Commands: `npm ci` (once, if `node_modules` is missing), `npm test`, `npm run build`. No migration, no data change, no change to `src/db/**` or `src/web/**`.

## Task 1: guard that longer stored requests still show (criterion 4)

Files: `test/app.test.ts`.

This is a regression guard for behaviour that must not change, so it passes before and after Task 2. It cannot be written as a failing test.

1. Append at the end of `test/app.test.ts`:

```ts
describe('a stored request longer than the limit', () => {
  it('still shows everywhere', async () => {
    const dates = { startDate: '2027-01-01', endDate: '2027-06-30' };
    const { lastInsertRowid } = db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (2, ?, ?)')
      .run(dates.startDate, dates.endDate);
    const id = Number(lastInsertRowid);

    for (const path of ['/', '/people/2']) {
      const html = mainOf(await listPage(path));
      expect(html).toContain('datetime="2027-01-01"');
      expect(html).toContain('datetime="2027-06-30"');
    }
    expect(await listPage('/calendar?month=2027-05')).toContain('<li>Ben Okafor</li>');
    expect(await listPage('/export.csv')).toContain('"Ben Okafor",2027-01-01,2027-06-30,');
    expect(await (await request('/api/requests')).json()).toMatchObject([{ id, ...dates }]);
    const one = await request(`/api/requests/${id}`);
    expect(one.status).toBe(200);
    expect(await one.json()).toMatchObject({ id, ...dates });
  });
});
```

2. Run `npm test`. Expected: passes, including the new test.
3. Commit: `test: keep longer stored requests visible (issue-53)`.

## Task 2: lower the limit to 90 days and update the docs (criteria 1, 2, 3, 5)

Files: `test/rules.test.ts`, `test/app.test.ts`, `src/leave/rules.ts`, `README.md`, `docs/api.md`.

1. In `test/rules.test.ts`:
   - In the `refuses half a day over %s` table, replace `['over 366 calendar days', '2028-01-01', '2029-01-01'],` with `['over 90 calendar days', '2027-01-01', '2027-04-01'],`.
   - Replace the `accepts 366 calendar days` test with:

```ts
  it('accepts 90 calendar days', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-03-31' }, today)).not.toThrow();
  });

  it('refuses 91 calendar days and names the limit', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-04-01' }, today)).toThrow(
      new ValidationError('A request can cover at most 90 calendar days'),
    );
  });
```

   - In the `refuses %s` table, replace the `over 366 calendar days` row with `['over 90 calendar days', { ...good, startDate: '2027-01-01', endDate: '2027-04-01' }],`.

2. In `test/app.test.ts`, below the `tooLateMessage` constant add:

```ts
const tooLong = { startDate: '2027-01-01', endDate: '2027-04-01' };
const tooLongMessage = 'A request can cover at most 90 calendar days';
```

   In `describe('pages', ...)`, after the test `refuses a start too far ahead in the form and keeps the typed dates`, add:

```ts
  it('refuses 91 days in the form and stores nothing', async () => {
    const response = await postForm('/requests', tooLong);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain(tooLongMessage);
    expect(store.listRequests()).toEqual([]);
  });
```

   In `describe('API', ...)`, after the test `refuses a start too far ahead`, add:

```ts
  it('refuses 91 days and stores nothing', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...tooLong }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: tooLongMessage });
    expect(store.listRequests()).toEqual([]);
  });
```

3. Run `npm test`. Expected: fails in the new `refuses 91 calendar days and names the limit` test, the `refuses over 90 calendar days` case, and the two new 91-day tests (form and API).
4. In `src/leave/rules.ts` change `const MAX_CALENDAR_DAYS = 366;` to `const MAX_CALENDAR_DAYS = 90;`. The check and its message already use the constant.
5. In `README.md` (section describing what a request counts) change `covers at most 366 calendar days` to `covers at most 90 calendar days`.
6. In `docs/api.md` (error table of `POST /api/requests`) change `A request can cover at most 366 calendar days` to `A request can cover at most 90 calendar days`.
7. Leave `docs/first-version-plan.md` as it is: it records an earlier plan.
8. Run `npm test`. Expected: passes. The `listRequestsBetween` case in `test/store.test.ts` (88 days) passes unchanged.
9. Run `npm run build`. Expected: passes.
10. Search `README.md`, `docs/api.md`, `src` and `test` for `366`. Expected: no match.
11. Commit: `feat: limit a request to 90 calendar days (issue-53)`.

## Acceptance criteria map

| Criterion | Task | Proof |
|---|---|---|
| 1: 90 days accepted | 2 | `accepts 90 calendar days` |
| 2: 91 days refused in form and API, nothing stored | 2 | the two 91-day tests in `test/app.test.ts` |
| 3: status 400 and exact message | 2 | the same two tests and the rules message test |
| 4: stored longer requests still show | 1 | `still shows everywhere` |
| 5: README and API docs say 90 | 2 | steps 5, 6 and 10 |
