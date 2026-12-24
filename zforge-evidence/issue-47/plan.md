# Answer a wrong method with 405: implementation plan (issue-47)

Spec: `zforge-evidence/issue-47/spec.md`. Tier: medium. Allowed project commands: `npm test`, `npm run build`, `npm ci`. No new dependency, no migration.

Approach: the router stays as it is. A small list of path shapes and their methods is consulted only where the router already gives up (the `default` case of the `switch` in `src/web/app.ts`). Every supported method and path returns before that point, apart from `GET /people/<segment>`, which is handled inside `default` and is checked first.

## Task 1: answer 405 with `Allow` (criteria 1 to 7)

Files: `test/app.test.ts`, `src/web/app.ts`.

### 1a. Failing tests first (`test/app.test.ts`)

Add after the `describe('the rest', ...)` block:

```ts
describe('wrong method', () => {
  const table: [string, string][] = [
    ['/', 'GET'],
    ['/?sort=name', 'GET'],
    ['/calendar', 'GET'],
    ['/requests/new', 'GET'],
    ['/requests', 'POST'],
    ['/act-as', 'POST'],
    ['/export.csv', 'GET'],
    ['/health', 'GET'],
    ['/people/1', 'GET'],
    ['/people/999', 'GET'],
    ['/people/abc', 'GET'],
    ['/requests/1/decision', 'POST'],
    ['/requests//decision', 'POST'],
    ['/api/people', 'GET'],
    ['/api/requests', 'GET, POST'],
    ['/api/requests?personId=1', 'GET, POST'],
    ['/api/requests/1', 'GET'],
    ['/api/requests/999', 'GET'],
    ['/api/requests/abc', 'GET'],
    ['/api/requests/1/decision', 'POST'],
    ['/api/requests//decision', 'POST'],
  ];

  const expectBody = async (response: Response, path: string, message: string) => {
    const api = path.startsWith('/api/');
    expect(response.headers.get('content-type')).toBe(`${api ? 'application/json' : 'text/plain'}; charset=utf-8`);
    expect(await response.text()).toBe(api ? JSON.stringify({ error: message }) : message);
  };

  it.each(table)('answers 405 on %s, allowing %s', async (path, allow) => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      if (allow.split(', ').includes(method)) continue;
      const response = await request(path, { method });
      expect(response.status, method).toBe(405);
      expect(response.headers.get('allow'), method).toBe(allow);
      await expectBody(response, path, 'Method not allowed');
    }
  });

  it.each(table)('keeps the 404 for HEAD and OPTIONS on %s', async (path) => {
    for (const method of ['HEAD', 'OPTIONS']) {
      const response = await request(path, { method });
      expect(response.status, method).toBe(404);
      expect(response.headers.get('allow'), method).toBeNull();
    }
  });

  it.each([
    '/nothing',
    '/requests/',
    '/requests/1',
    '/people/',
    '/people/1/',
    '/health/',
    '/api/nothing',
    '/api/people/',
    '/api/requests/',
    '/api/requests/1/x',
  ])('answers 404 without Allow on %s, whatever the method', async (path) => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await request(path, { method });
      expect(response.status, method).toBe(404);
      expect(response.headers.get('allow'), method).toBeNull();
      await expectBody(response, path, 'Not found');
    }
  });

  it.each(['/people/999', '/api/requests/999', '/?personId=99'])('sends no Allow with the 404 of %s', async (path) => {
    const response = await request(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('allow')).toBeNull();
  });

  it.each(['/requests', '/api/requests'])('answers 405 to a body over 16 KB on PUT %s', async (path) => {
    const response = await request(path, { method: 'PUT', body: 'x'.repeat(16 * 1024 + 1) });
    expect(response.status).toBe(405);
  });

  it('changes no data and sets no cookie', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const before = store.listRequests();
    const json = { 'content-type': 'application/json' };
    const attempts: [string, RequestInit][] = [
      ['/act-as', { method: 'PUT', body: new URLSearchParams({ personId: '6' }) }],
      ['/requests', { method: 'PUT', body: new URLSearchParams(tooLate) }],
      ['/requests', { method: 'PATCH', body: new URLSearchParams(week) }],
      ['/api/requests', { method: 'PUT', headers: json, body: JSON.stringify({ personId: 1, ...week }) }],
      [`/api/requests/${id}`, { method: 'DELETE' }],
      [`/api/requests/${id}/decision`, { method: 'PUT', headers: json, body: '{"decision":"approved","actorId":6}' }],
      [`/requests/${id}/decision`, { method: 'PUT', headers: { cookie: 'act_as=6' }, body: new URLSearchParams({ decision: 'approved' }) }],
    ];
    for (const [path, init] of attempts) {
      const response = await request(path, init);
      expect(response.status, path).toBe(405);
      expect(response.headers.get('set-cookie'), path).toBeNull();
    }
    expect(store.listRequests()).toEqual(before);
  });
});
```

Change the existing cases that expect 404 for a wrong method on a known path (they are covered by the table above, so remove them from the 404 lists):

- `it.each(...)('answers the plain 404 to %s %s')` in `describe('person page')`: remove `['POST', '/people/1']`.
- `it.each(...)('answers 404 to %s %s')` in `describe('the rest')`: remove `['GET', '/requests']`, `['POST', '/']` and `['DELETE', '/api/requests']`; `['GET', '/nothing']` and `['GET', '//']` stay.
- `it.each(...)('answers a JSON 404 to %s %s')`: remove `['DELETE', '/api/requests/1']` and `['DELETE', '/api/requests']`.
- `it.each(...)('answers a plain-text 404 to %s %s')`: remove `['POST', '/']`.

Add the removed cases as their own test inside `describe('wrong method')`, so that each still reads as the ticket's example:

```ts
  it.each([
    ['GET', '/requests', 'POST'],
    ['POST', '/', 'GET'],
    ['POST', '/people/1', 'GET'],
    ['DELETE', '/api/requests', 'GET, POST'],
    ['DELETE', '/api/requests/1', 'GET'],
  ])('answers 405 to %s %s', async (method, path, allow) => {
    const response = await request(path, { method });
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe(allow);
  });
```

In `describe('request log')`, test `leaves out GET /health only`: expect `['POST /health 405']` instead of `['POST /health 404']`.

Run `npm test`. Expected: fails. The new 405 tests and the changed log test get 404 instead of 405. The HEAD, OPTIONS and unknown-path tests already pass; they guard behaviour that must not change.

### 1b. Implementation (`src/web/app.ts`)

Add above `handle`:

```ts
/** The path shapes the router serves, each with its methods. A new route needs its entry here. */
const KNOWN_PATHS: [RegExp, string][] = [
  [/^\/$/, 'GET'],
  [/^\/calendar$/, 'GET'],
  [/^\/requests\/new$/, 'GET'],
  [/^\/requests$/, 'POST'],
  [/^\/act-as$/, 'POST'],
  [/^\/export\.csv$/, 'GET'],
  [/^\/health$/, 'GET'],
  [/^\/people\/[^/]+$/, 'GET'],
  [/^\/requests\/[^/]*\/decision$/, 'POST'],
  [/^\/api\/people$/, 'GET'],
  [/^\/api\/requests$/, 'GET, POST'],
  [/^\/api\/requests\/[^/]+$/, 'GET'],
  [/^\/api\/requests\/[^/]*\/decision$/, 'POST'],
];

/** For a request no route has answered: 405 on a known path, else 404. HEAD and OPTIONS always get 404. */
function answerUnmatched(req: IncomingMessage, res: ServerResponse, path: string): void {
  const allow = KNOWN_PATHS.filter(([shape]) => shape.test(path))
    .map(([, methods]) => methods)
    .join(', ');
  const wrongMethod = allow !== '' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (wrongMethod) res.setHeader('allow', allow);
  const status = wrongMethod ? 405 : 404;
  const message = wrongMethod ? 'Method not allowed' : 'Not found';
  if (path.startsWith('/api/')) return sendJson(res, status, { error: message });
  return sendText(res, status, message);
}
```

In the `default` case of the `switch`, replace

```ts
      if (path.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found' });
      if (segment === undefined) return sendText(res, 404, 'Not found');
```

with

```ts
      if (segment === undefined) return answerUnmatched(req, res, path);
```

(`segment` is set only for `GET /people/<segment>`, never for a path under `/api/`.) The request body is not read, and `logRequest` records the status without any change.

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit: `issue-47: answer a wrong method on a known path with 405 and Allow`

## Task 2: documentation (criterion 8)

Files: `docs/api.md`, `README.md`. Documentation only, so there is no failing test to write.

In `docs/api.md`, in the error table, replace the row

```
| 404 | under `/api/`, JSON `{"error": "Not found"}`; elsewhere, plain text `Not found` | the server has no such method and path |
```

with

```
| 404 | under `/api/`, JSON `{"error": "Not found"}`; elsewhere, plain text `Not found` | the server has no such path, or the method is `HEAD` or `OPTIONS` and it has no such method and path |
| 405 | under `/api/`, JSON `{"error": "Method not allowed"}`; elsewhere, plain text `Method not allowed` | the path is served, but not for this method; the `Allow` header names the methods it serves |
```

and replace the paragraph starting "The second 404 covers" with

```
The second 404 covers an unknown path, including one with a trailing slash, such as `/api/people/`. A known path asked with another method gets 405 with an `Allow` header, such as `Allow: GET, POST` for `/api/requests`; this does not look at whether the id in the path exists. `HEAD` and `OPTIONS` get no 405: they still get 404, and `Allow` never lists them.
```

In `README.md`, replace the paragraph starting "An unmatched request under `/api/`" with

```
A known path asked with a method it does not serve gets status 405 with an `Allow` header naming the methods it does serve, and `{"error":"Method not allowed"}` under `/api/` or a plain-text `Method not allowed` elsewhere. `HEAD` and `OPTIONS` are the exception: they still get 404. An unknown path gets status 404, with `{"error":"Not found"}` under `/api/` and a plain-text `Not found` elsewhere.
```

Check by reading both files: neither says any more that there is no 405. Run `npm test` and `npm run build`. Expected: both pass.

Commit: `issue-47: document the 405 answer`

## Acceptance criteria map

| Criterion | Task | Covered by |
|---|---|---|
| 1 `DELETE /api/requests` | 1 | `answers 405 to DELETE /api/requests` and the table row with its body |
| 2 every row of the table | 1 | `answers 405 on %s, allowing %s` |
| 3 content types and bodies | 1 | `expectBody` in the table test |
| 4 unknown paths | 1 | `answers 404 without Allow on %s` |
| 5 `HEAD`, `OPTIONS` | 1 | `keeps the 404 for HEAD and OPTIONS on %s` |
| 6 supported requests unchanged | 1 | the existing tests, unchanged |
| 7 no data change, no cookie | 1 | `changes no data and sets no cookie` |
| 8 docs | 2 | reading `docs/api.md` and `README.md` |
