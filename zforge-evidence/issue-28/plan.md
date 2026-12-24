# Filter requests by team (issue-28): implementation plan

**Goal:** `GET /api/requests?team=<name>` returns the requests of the people in that team, together with `personId` when given.

**Architecture:** `LeaveStore.listRequests` gets one more optional condition on the already joined `people` table; the route passes the query value through. No migration, no new response fields.

**Constraints (from the spec):**
- The team name is bound as an SQL parameter, matched exactly (case, spaces), not trimmed.
- An empty `team=` answers `[]`; a repeated `team` counts its first value.
- `personId` is checked as before. The list page, person page, calendar and CSV export do not change.
- Only `npm test`, `npm run build` and `npm ci` are run. Run `npm ci` once first if `node_modules` is missing.

## Task 1: the store filters by team

**Files:** modify `src/db/store.ts` (`listRequests`), test `test/store.test.ts`.

**Criteria:** 1, 2, 3, 4, 6 (store side).

- [ ] **Write the failing test.** In `test/store.test.ts`, inside `describe('LeaveStore')`, after the test `lists by start date, and one person when asked`:

```ts
  it('lists one team, alone or with one person', () => {
    const store = newStore();
    const later = store.addRequest({ personId: 2, startDate: '2027-03-01', endDate: '2027-03-02' });
    const cedar = store.addRequest({ personId: 4, startDate: '2027-02-01', endDate: '2027-02-02' });
    const first = store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-02' });
    const second = store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-02' });
    expect(store.listRequests({ team: 'Maple' })).toEqual([first, second, later]);
    expect(store.listRequests({ team: 'Cedar' })).toEqual([cedar]);
    expect(store.listRequests({ team: 'Maple', personId: 2 })).toEqual([later]);
    expect(store.listRequests({ team: 'Maple', personId: 4 })).toEqual([]);
    expect(store.listRequests({ team: '' })).toEqual([]);
    expect(store.listRequests({ team: "' OR '1'='1" })).toEqual([]);
  });
```

- [ ] **Run** `npm test`. Expected: FAIL in `lists one team, alone or with one person` (all four requests come back for `Maple`).
- [ ] **Implement.** In `src/db/store.ts`, change the signature of `listRequests` and add one condition after the `personId` one:

```ts
  listRequests(filter: { personId?: number; team?: string; from?: string; to?: string } = {}): LeaveRequest[] {
```

```ts
    add('r.person_id = ?', filter.personId);
    add('p.team = ?', filter.team);
```

`add` skips only `undefined`, so an empty string stays a condition that matches nobody.

- [ ] **Run** `npm test`. Expected: PASS. **Run** `npm run build`. Expected: passes.
- [ ] **Commit:** `git add src/db/store.ts test/store.test.ts` then `git commit -m "feat: filter requests by team in the store (issue-28)"`

## Task 2: the API reads `team`

**Files:** modify `src/web/app.ts` (`case 'GET /api/requests'`), test `test/app.test.ts`.

**Criteria:** 1, 2, 3, 4, 5, 6, 8.

- [ ] **Write the failing tests.** In `test/app.test.ts`, inside `describe('API')`, after the test `lists requests, all or for one person`:

```ts
  it('lists the requests of one team, by start date and then id', async () => {
    const later = store.addRequest({ personId: 2, startDate: monday(1), endDate: monday(1) });
    store.addRequest({ personId: 4, ...week });
    const first = store.addRequest({ personId: 1, ...week });
    const second = store.addRequest({ personId: 3, ...week });
    const response = await request('/api/requests?team=Maple');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([first, second, later]);
  });

  it('combines team with personId', async () => {
    const maple = store.addRequest({ personId: 2, ...week });
    store.addRequest({ personId: 4, ...week });
    const inside = await request('/api/requests?team=Maple&personId=2');
    expect(inside.status).toBe(200);
    expect(await inside.json()).toEqual([maple]);
    const outside = await request('/api/requests?team=Maple&personId=4');
    expect(outside.status).toBe(200);
    expect(await outside.json()).toEqual([]);
  });

  it.each(['Birch', '', 'maple', '%20Maple', 'Maple%20'])('lists nothing for the team %j', async (team) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/api/requests?team=${team}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it('percent-decodes the team name', async () => {
    const one = store.addRequest({ personId: 1, ...week });
    expect(await (await request('/api/requests?team=M%61ple')).json()).toEqual([one]);
  });

  it('refuses a malformed personId when team is given', async () => {
    const response = await request('/api/requests?team=Maple&personId=abc');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'personId must be a positive whole number' });
  });

  it('takes the first team when it is given twice', async () => {
    const maple = store.addRequest({ personId: 1, ...week });
    const cedar = store.addRequest({ personId: 4, ...week });
    expect(await (await request('/api/requests?team=Maple&team=Cedar')).json()).toEqual([maple]);
    expect(await (await request('/api/requests?team=Cedar&team=Maple')).json()).toEqual([cedar]);
  });
```

Criterion 6 (no `team`) stays covered by the existing tests `lists requests, all or for one person`, `lists more than 50 requests, all or for one person` and `refuses to list for personId %j`.

- [ ] **Run** `npm test`. Expected: FAIL in the new team tests (the route ignores `team`); `refuses a malformed personId when team is given` already passes.
- [ ] **Implement.** Replace the `GET /api/requests` case in `src/web/app.ts`:

```ts
    case 'GET /api/requests': {
      // get() returns the first value when a field is given more than once.
      const params = new URLSearchParams(query);
      const wanted = params.get('personId');
      const team = params.get('team') ?? undefined;
      if (wanted === null) return sendJson(res, 200, store.listRequests({ team }));
      const personId = toId(wanted);
      if (Number.isNaN(personId)) return sendJson(res, 400, { error: 'personId must be a positive whole number' });
      return sendJson(res, 200, store.listRequests({ personId, team }));
    }
```

- [ ] **Run** `npm test`. Expected: PASS. **Run** `npm run build`. Expected: passes.
- [ ] **Commit:** `git add src/web/app.ts test/app.test.ts` then `git commit -m "feat: GET /api/requests?team= (issue-28)"`

## Task 3: describe the query field

**Files:** modify `docs/api.md` (section `## GET /api/requests`), `README.md` (route table).

**Criteria:** 7. Documentation only, so there is no failing test; the check is that the suite and the build still pass.

- [ ] In `docs/api.md`, replace the first sentence of the section with:

```markdown
All requests, or those of one person, one team or both filters together, ordered by `startDate`, then `id`.
```

- [ ] Add this row under the `personId` row of its **Request fields** table:

```markdown
| `team` | query | no | only the requests of the people now in this team; the name must match exactly, including case and spaces; an empty value matches nobody; if given more than once, the first counts |
```

- [ ] Replace the line `An id that no person has is not an error: the answer is 200 with `[]`.` with:

```markdown
An id that no person has, a team that no person is in, and a `personId` outside the named `team` are not errors: the answer is 200 with `[]`. `team` only narrows the answer; it is not access control.
```

- [ ] In the section's **Example** part, leave the existing example as it is and add this after its JSON response block:

````markdown
The requests of one team:

```
curl "http://127.0.0.1:3000/api/requests?team=Maple"
```
````

- [ ] In `README.md`, replace the row ``| `GET /api/requests?personId=` | requests, all or one person's |`` with:

```markdown
| `GET /api/requests?personId=&team=` | requests: all, or narrowed by person, by team or by both |
```

- [ ] **Run** `npm test`. Expected: PASS. **Run** `npm run build`. Expected: passes.
- [ ] **Commit:** `git add docs/api.md README.md` then `git commit -m "docs: the team query field of GET /api/requests (issue-28)"`

## Coverage of the acceptance criteria

| Criterion | Task |
|---|---|
| 1 team filter and order | 1, 2 |
| 2 team with a person in it | 1, 2 |
| 3 team with a person outside it | 1, 2 |
| 4 unknown, empty, other case, spaces | 2 (empty and hostile value also 1) |
| 5 malformed `personId` | 2 |
| 6 unchanged without `team` | 1, 2 (existing tests) |
| 7 docs | 3 |
| 8 repeated `team` | 2 |
