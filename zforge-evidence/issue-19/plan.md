# Refuse overlapping requests of one person: implementation plan (issue-19, #19)

**Goal:** `LeaveStore.addRequest` refuses a request that shares a calendar day with a stored, not declined request of the same person, and names that request's dates.

**Approach:** one parameterised query in `src/db/store.ts`, after the input checks and the person lookup, before the insert, with no `await` in between. Both routes already turn a `ValidationError` into a 400, so `src/web/**` does not change. No migration.

**Commands:** `npm ci` (once, if `node_modules` is missing), `npm test`, `npm run build`.

**Dates used below:** 2027-01-04 is a Monday, so 01-09/10 and 01-16/17 are weekends.

## Task 1: refuse an overlapping request (criteria 1 to 7)

**Files:** `test/store.test.ts`, `test/app.test.ts`, `src/db/store.ts`

### 1.1 Failing store tests

In `test/store.test.ts`, add inside `describe('LeaveStore', ...)`:

```ts
  const taken = 'This person already has a request from 2027-01-11 to 2027-01-15 that shares a day with this one';

  const storeWithOneWeek = () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-11', endDate: '2027-01-15' });
    return store;
  };

  it.each([
    ['the same period', '2027-01-11', '2027-01-15'],
    ['an overlap at the start', '2027-01-07', '2027-01-12'],
    ['an overlap at the end', '2027-01-14', '2027-01-19'],
    ['a period inside it', '2027-01-12', '2027-01-13'],
    ['a period around it', '2027-01-07', '2027-01-19'],
    ['only its first day', '2027-01-07', '2027-01-11'],
    ['only its last day', '2027-01-15', '2027-01-19'],
  ])('refuses %s of the same person', (_name, startDate, endDate) => {
    const store = storeWithOneWeek();
    expect(() => store.addRequest({ personId: 1, startDate, endDate })).toThrow(new ValidationError(taken));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['ends the day before', '2027-01-07', '2027-01-10'],
    ['starts the day after', '2027-01-16', '2027-01-19'],
  ])('accepts a period that %s another', (_name, startDate, endDate) => {
    const store = storeWithOneWeek();
    store.addRequest({ personId: 1, startDate, endDate });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('accepts days that only another person has asked for', () => {
    const store = storeWithOneWeek();
    store.addRequest({ personId: 2, startDate: '2027-01-11', endDate: '2027-01-15' });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('refuses a period that shares only weekend days', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-08', endDate: '2027-01-10' });
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-09', endDate: '2027-01-12' })).toThrow(
      new ValidationError(
        'This person already has a request from 2027-01-08 to 2027-01-10 that shares a day with this one',
      ),
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it('names the overlapping request that starts first', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-18', endDate: '2027-01-22' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-04 to 2027-01-08',
    );
  });
```

### 1.2 Failing route tests

In `test/app.test.ts`, add after `const week = ...`:

```ts
const taken = 'This person already has a request from 2027-01-04 to 2027-01-08 that shares a day with this one';
```

Inside `describe('pages', ...)`:

```ts
  it('refuses an overlapping request on the form and keeps the typed dates', async () => {
    store.addRequest({ personId: 1, ...week });
    const response = await postForm('/requests', { startDate: '2027-01-07', endDate: '2027-01-12' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(taken);
    expect(html).toContain('value="2027-01-07"');
    expect(html).toContain('value="2027-01-12"');
    expect(store.listRequests()).toHaveLength(1);
  });
```

Inside `describe('API', ...)`:

```ts
  it('answers 400 to an overlapping request', async () => {
    store.addRequest({ personId: 4, ...week });
    const response = await postJson(JSON.stringify({ personId: 4, ...week }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: taken });
    expect(store.listRequests()).toHaveLength(1);
  });
```

### 1.3 Run

`npm test`. Expected: fails. The refusal tests (seven shapes, weekend days, first-starting, form, API) fail because the request is accepted. The neighbouring-period and other-person tests already pass: they guard against refusing too much.

### 1.4 Implement

In `src/db/store.ts`, in `addRequest`, between the person lookup and the insert:

```ts
    // Periods include both ends, so they share a calendar day when each starts no later than the other ends.
    const other = this.db
      .prepare(
        `SELECT start_date, end_date FROM leave_requests
         WHERE person_id = ? AND start_date <= ? AND end_date >= ?
         ORDER BY start_date, id LIMIT 1`,
      )
      .get(personId, endDate, startDate);
    if (other) {
      throw new ValidationError(
        `This person already has a request from ${other.start_date} to ${other.end_date} that shares a day with this one`,
      );
    }
```

### 1.5 Run

`npm test`: passes. `npm run build`: passes.

**Commit:** `Refuse overlapping requests of one person (#19)`

## Task 2: declined requests do not block (criteria 8 and 9)

**Files:** `test/store.test.ts`, `src/db/store.ts`

### 2.1 Failing tests

In `test/store.test.ts`, add inside `describe('LeaveStore', ...)`. No code on this branch sets a status, so the tests set it in the database:

```ts
  const storeWithStatuses = (...stored: [status: string, startDate: string, endDate: string][]) => {
    const { db } = openDatabase(':memory:', migrations);
    const store = new LeaveStore(db);
    for (const [status, startDate, endDate] of stored) {
      const { id } = store.addRequest({ personId: 1, startDate, endDate });
      db.prepare('UPDATE leave_requests SET status = ? WHERE id = ?').run(status, id);
    }
    return store;
  };

  it('accepts days of declined requests', () => {
    const store = storeWithStatuses(
      ['declined', '2027-01-04', '2027-01-08'],
      ['declined', '2027-01-11', '2027-01-15'],
    );
    store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-12' });
    expect(store.listRequests()).toHaveLength(3);
  });

  it.each(['pending', 'approved'])('refuses days of a request with the status %s', (status) => {
    const store = storeWithStatuses([status, '2027-01-04', '2027-01-08']);
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' })).toThrow(
      ValidationError,
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it('names the request that is not declined when a declined one overlaps too', () => {
    const store = storeWithStatuses(
      ['declined', '2027-01-04', '2027-01-08'],
      ['pending', '2027-01-18', '2027-01-22'],
    );
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-18 to 2027-01-22',
    );
    expect(store.listRequests()).toHaveLength(2);
  });
```

### 2.2 Run

`npm test`. Expected: fails in "accepts days of declined requests" and "names the request that is not declined". The `pending` and `approved` cases already pass.

### 2.3 Implement

In the query of `addRequest` in `src/db/store.ts`, change the condition to exclude only `declined`, so that a status added later still blocks:

```sql
WHERE person_id = ? AND status <> 'declined' AND start_date <= ? AND end_date >= ?
```

The bound parameters stay `(personId, endDate, startDate)`.

### 2.4 Run

`npm test`: passes. `npm run build`: passes.

**Commit:** `Let declined requests not block new ones (#19)`

## Task 3: document the rule

**Files:** `README.md`

No test: text only. At the end of the paragraph that starts "A request counts Monday to Friday" add:

```
It is refused if it shares a calendar day, weekends included, with another request of the same person that is not declined.
```

Run `npm test`: passes. Run `npm run build`: passes.

**Commit:** `Document the overlap rule (#19)`

## Criteria coverage

| Criterion | Task and test |
|---|---|
| 1 overlap shapes refused, not stored | 1: "refuses %s of the same person" |
| 2 message dates, earliest start | 1: same, and "names the overlapping request that starts first" |
| 3 other people | 1: "accepts days that only another person has asked for" |
| 4 weekend days only | 1: "refuses a period that shares only weekend days" |
| 5 neighbouring periods | 1: "accepts a period that %s another" |
| 6 API 400 | 1: "answers 400 to an overlapping request" |
| 7 form 400 | 1: "refuses an overlapping request on the form..." |
| 8 declined only | 2: "accepts days of declined requests" |
| 9 other statuses block | 2: status cases and "names the request that is not declined..." |

## Note for merging

Issue 10 may also change `src/db/store.ts`. Whichever merges second resolves the conflict and checks that the stored status is spelled `declined`.
