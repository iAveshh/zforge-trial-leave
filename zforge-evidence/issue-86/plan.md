# Plan: allow a morning and an afternoon request on the same day (issue-86, #86)

Tier: medium. Spec: `zforge-evidence/issue-86/spec.md`. Two tasks, each leaves the tree green.

Only the conflict query in `LeaveStore.addRequest` changes. No migration, route, input or dependency. The message, status and choice of the named request (earliest start) stay. No change to the calendar, list, person page or export.

## Task 1: the overlap rule excepts opposite halves (criteria 1 to 8)

Files: `test/store.test.ts`, `test/app.test.ts`, `src/db/store.ts`

### Failing tests first

In `test/store.test.ts`, inside `describe('LeaveStore', ...)`, after the test `names the request that is not declined when a declined one overlaps too`, add:

```ts
  const day = '2027-01-13';
  const takenDay = `This person already has a request from ${day} to ${day} that shares a day with this one`;
  const addDay = (store: LeaveStore, dayPart: string | null) =>
    store.addRequest({ personId: 1, startDate: day, endDate: day, dayPart });

  it.each([
    ['morning', 'afternoon'],
    ['afternoon', 'morning'],
  ])('accepts the other half of a day after the %s', (first, second) => {
    const store = newStore();
    addDay(store, first);
    addDay(store, second);
    expect(store.listRequests()).toMatchObject([
      { dayPart: first, days: 0.5 },
      { dayPart: second, days: 0.5 },
    ]);
  });

  it.each(['morning', 'afternoon'])('refuses a second request for the %s', (dayPart) => {
    const store = newStore();
    addDay(store, dayPart);
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['morning', '2027-01-11'],
    ['morning', '2027-01-13'],
    ['afternoon', '2027-01-15'],
  ])('refuses the %s of %s inside a week of whole days', (dayPart, date) => {
    const store = storeWithOneWeek();
    expect(() => store.addRequest({ personId: 1, startDate: date, endDate: date, dayPart })).toThrow(
      new ValidationError(taken),
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each(['morning', 'afternoon'])('refuses the %s of a day requested whole', (dayPart) => {
    const store = newStore();
    addDay(store, null);
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['morning', day, day],
    ['afternoon', day, day],
    ['morning', '2027-01-11', '2027-01-15'],
    ['afternoon', '2027-01-11', '2027-01-15'],
  ])('refuses whole days over a %s request (%s to %s)', (dayPart, startDate, endDate) => {
    const store = newStore();
    addDay(store, dayPart);
    expect(() => store.addRequest({ personId: 1, startDate, endDate })).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  // The afternoon is stored first, so the other half comes first in the query's order.
  it.each(['morning', 'afternoon', null])('refuses %j when both halves are stored', (dayPart) => {
    const store = newStore();
    addDay(store, 'afternoon');
    addDay(store, 'morning');
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(2);
  });

  it.each(['morning', 'afternoon'])('accepts either half after a declined %s', (declined) => {
    for (const dayPart of ['morning', 'afternoon']) {
      const store = newStore();
      store.answerRequest(addDay(store, declined).id, 'declined', 6);
      expect(addDay(store, dayPart)).toMatchObject({ dayPart });
    }
  });

  it('treats an approved half like a pending one', () => {
    const store = newStore();
    store.answerRequest(addDay(store, 'morning').id, 'approved', 6);
    expect(() => addDay(store, 'morning')).toThrow(new ValidationError(takenDay));
    expect(addDay(store, 'afternoon')).toMatchObject({ dayPart: 'afternoon' });
  });
```

In `test/app.test.ts`, after the test `refuses half a day over two days and keeps the choice` (where the constant `monday`, a one-day period, is in scope), add:

```ts
  it('accepts the other half of a day from the form and refuses the same half', async () => {
    expect((await postForm('/requests', { ...monday, dayPart: 'morning' })).status).toBe(303);
    expect((await postForm('/requests', { ...monday, dayPart: 'afternoon' })).status).toBe(303);
    const response = await postForm('/requests', { ...monday, dayPart: 'afternoon' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain(
      'This person already has a request from 2027-01-04 to 2027-01-04 that shares a day with this one',
    );
    expect(store.listRequests()).toHaveLength(2);
  });
```

and after the test `adds half a day in the %s` of the API tests (where `oneDay` is defined), add:

```ts
  it('accepts the other half of a day and refuses the same half', async () => {
    const send = (dayPart: string) => postJson(JSON.stringify({ ...oneDay, dayPart }));
    expect((await send('morning')).status).toBe(201);
    expect((await send('afternoon')).status).toBe(201);
    const response = await send('morning');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'This person already has a request from 2027-01-04 to 2027-01-04 that shares a day with this one',
    });
    expect(store.listRequests()).toHaveLength(2);
  });
```

Run: `npm test`. Expected: FAILS. The tests that add the other half (store, form, API, approved half) and the three `when both halves are stored` cases (their setup stores both halves) fail with the overlap refusal; the other refusal tests and the declined tests already pass.

### Implementation

In `src/db/store.ts`, replace the comment and query in `addRequest` with:

```ts
    // Periods include both ends, so they share a calendar day when each starts no later than the other ends.
    // Two half days with different parts do not conflict. A comparison with NULL is not true, so whole days are named.
    const other = this.db
      .prepare(
        `SELECT start_date, end_date FROM leave_requests
         WHERE person_id = ? AND status <> 'declined' AND start_date <= ? AND end_date >= ?
           AND (? IS NULL OR day_part IS NULL OR day_part = ?)
         ORDER BY start_date, id LIMIT 1`,
      )
      .get(personId, endDate, startDate, dayPart, dayPart);
```

Run: `npm test`. Expected: passes, including the existing overlap tests for whole days, declined requests and other people (criterion 7).

Run: `npm run build`. Expected: passes.

Commit: `issue-86: allow a morning and an afternoon request on the same day`

## Task 2: document the exception (criterion 9)

Files: `test/docs.test.ts` (new, unless a test of the documents exists by then), `README.md`, `docs/api.md`

### Failing test first

Create `test/docs.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('documents', () => {
  it.each(['../README.md', '../docs/api.md'])('%s says that the two halves of a day do not overlap', (path) => {
    const text = readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(text).toContain('a morning and an afternoon of the same day do not overlap');
  });
});
```

Run: `npm test`. Expected: FAILS for both files.

### Implementation

In `README.md`, in the paragraph that starts "A request counts Monday to Friday", replace the sentence
"It is refused if it shares a calendar day, weekends included, with another request of the same person that is not declined."
with
"It is refused if it shares a calendar day, weekends included, with another request of the same person that is not declined; a morning and an afternoon of the same day do not overlap."

In `docs/api.md`, in the error row for "This person already has a request from ...", replace the last cell with:
"the period shares a calendar day, weekends included, with a request of the same person that is not declined, except that a morning and an afternoon of the same day do not overlap; the dates are those of the conflicting request, the one that starts first if there are several"

Run: `npm test`. Expected: passes.

Run: `npm run build`. Expected: passes.

Commit: `issue-86: document that two halves of a day do not overlap`

## Criteria map

| Criterion | Task | Test |
| --- | --- | --- |
| 1, 2 | 1 | accepts the other half of a day |
| 3 | 1 | refuses a second request for the same half |
| 4 | 1 | refuses a half inside a week of whole days, and of a day requested whole |
| 5 | 1 | refuses whole days over a half |
| 6 | 1 | refuses when both halves are stored |
| 7 | 1 | existing overlap tests, declined and approved half tests |
| 8 | 1 | form and API tests |
| 9 | 2 | `test/docs.test.ts` |
