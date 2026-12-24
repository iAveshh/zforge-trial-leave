# Plan: return one request by its id (issue-14)

Spec: `zforge-evidence/issue-14/spec.md`. Tier: medium. Three tasks, in order; each leaves the tree green.

Commands: `npm test` (all tests) and `npm run build`. No other project command. Run `npm ci` first only if dependencies are missing. No migration, no new dependency, no formatting step.

## Task 1: find one request in the store

Files: `src/db/store.ts`, `test/store.test.ts`. Supports criteria 1 and 2.

1. Failing test: in `test/store.test.ts`, inside `describe('LeaveStore', ...)`, add:

```ts
  it('finds a request, or nothing', () => {
    const store = newStore();
    const added = store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(store.getRequest(added.id)).toEqual(added);
    expect(store.getRequest(added.id + 1)).toBeUndefined();
    expect(store.getRequest(Number('123456789012345678901'))).toBeUndefined();
  });
```

2. Run `npm test`. Expected: the new test fails with `store.getRequest is not a function`; all others pass.
3. Implement in `src/db/store.ts`. Add to `LeaveStore`, before `addRequest`:

```ts
  getRequest(id: number): LeaveRequest | undefined {
    const row = this.db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`).get(id);
    return row && toRequest(row);
  }
```

and replace the last line of `addRequest` with:

```ts
    return this.getRequest(Number(lastInsertRowid))!;
```

4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: find one leave request by id`

## Task 2: the route `GET /api/requests/<id>`

Files: `src/web/app.ts`, `test/app.test.ts`. Criteria 1, 2, 3, 4, 5 and 7.

1. Failing tests: in `test/app.test.ts`, inside `describe('API', ...)`, add:

```ts
  it('returns one request as it is in the list', async () => {
    store.addRequest({ personId: 1, ...week });
    const two = store.addRequest({ personId: 2, ...week });
    const listed = (await (await request('/api/requests')).json()) as { id: number }[];
    for (const path of [`/api/requests/${two.id}`, `/api/requests/${two.id}?x=1`]) {
      const response = await request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(await response.json()).toEqual(listed.find((item) => item.id === two.id));
    }
  });

  it.each(['99', '123456789012345678901'])('answers 404 naming the unknown id %s', async (id) => {
    for (const query of ['', '?x=1']) {
      const response = await request(`/api/requests/${id}${query}`);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: `No request has the id ${id}` });
    }
  });

  it.each(['abc', '0', '-1', '1.5', '01'])('answers 400 to the request id %j', async (id) => {
    for (const query of ['', '?x=1']) {
      const response = await request(`/api/requests/${id}${query}`);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'id must be a positive whole number' });
    }
  });
```

and inside `describe('the rest', ...)`, add:

```ts
  it.each([
    ['GET', '/api/requests/'],
    ['GET', '/api/requests/1/x'],
    ['DELETE', '/api/requests/1'],
  ])('answers Not found as text to %s %s', async (method, path) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('Not found');
  });
```

2. Run `npm test`. Expected: the new 200, unknown-id and bad-id tests fail (the route answers 404 `Not found`). The three `Not found` cases already pass; they guard the neighbouring paths. Existing tests pass.
3. Implement in `src/web/app.ts`, in `handle`, between the `const [path = '', ...query]` line and the `switch`:

```ts
  const wantedId = req.method === 'GET' ? /^\/api\/requests\/([^/]+)$/.exec(path)?.[1] : undefined;
  if (wantedId !== undefined) {
    const id = toId(wantedId);
    if (Number.isNaN(id)) return sendJson(res, 400, { error: 'id must be a positive whole number' });
    const found = store.getRequest(id);
    if (!found) return sendJson(res, 404, { error: `No request has the id ${wantedId}` });
    return sendJson(res, 200, found);
  }
```

The 404 message uses `wantedId` (the text as sent), not the number. Do not percent-decode.

4. Run `npm test`. Expected: all pass, including the existing list and add tests (criterion 4). Run `npm run build`. Expected: passes.
5. Commit: `feat: add GET /api/requests/<id>`

## Task 3: document the route

Files: `README.md`. Criterion 6.

1. No automated test: this is one row of documentation. Check by reading the file.
2. In the table under `## Pages and API`, after the `GET /api/requests?personId=` row, add:

```markdown
| `GET /api/requests/<id>` | one request; 404 if there is none, 400 if the id is not a positive whole number |
```

3. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
4. Commit: `docs: list GET /api/requests/<id>`

## Coverage

| Criterion | Task |
|---|---|
| 1 | 1, 2 |
| 2 | 1, 2 |
| 3 | 2 |
| 4 | 2 (existing tests) |
| 5 | 2 |
| 6 | 3 |
| 7 | 2 |
