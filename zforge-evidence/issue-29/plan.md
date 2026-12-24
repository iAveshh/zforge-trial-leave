# Plan: answer unknown API routes with JSON (issue-29, #29)

Spec: `zforge-evidence/issue-29/spec.md`. The spec's open question (wrong method on a known API path) was approved as proposed: it gets the JSON 404.

**Goal:** an unmatched request under `/api/` gets 404 with `{"error":"Not found"}`; every other unmatched request keeps the plain-text `Not found`.

**Architecture:** one branch in the `default` case of the route switch in `handle`, using the existing `sendJson` and `sendText` helpers.

**Stack:** TypeScript, Node `http`, Vitest. No new dependency, schema or configuration change.

**Commands:** `npm ci` (only if `node_modules` is missing), `npm test`, `npm run build`. No others.

## Task 1: JSON 404 under `/api/`

Acceptance criteria: 1, 2, 3, 4, 5.

Files:
- Test: `test/app.test.ts`
- Modify: `src/web/app.ts` (the `default` case of `handle`)

- [ ] **Step 1: write the failing tests.** In `test/app.test.ts`, inside `describe('the rest', ...)`, add the following after the `'answers 404 to %s %s'` test. Keep that test as it is.

```ts
  it.each([
    ['GET', '/api/nothing'],
    ['GET', '/api/'],
    ['GET', '/api/requests/1'],
    ['GET', '/api/nothing?x=1'],
    ['POST', '/api/nothing'],
    ['PUT', '/api/nothing'],
    ['DELETE', '/api/nothing'],
    ['DELETE', '/api/requests'],
  ])('answers a JSON 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await response.text()).toBe('{"error":"Not found"}');
  });

  it('answers a JSON 404 without a body to HEAD under /api/', async () => {
    const response = await request('/api/nothing', { method: 'HEAD' });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await response.text()).toBe('');
  });

  it.each([
    ['GET', '/nothing'],
    ['GET', '/api'],
    ['GET', '/apix'],
    ['GET', '/API/x'],
    ['GET', '//api/x'],
    ['POST', '/'],
  ])('answers a plain-text 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('Not found');
  });
```

- [ ] **Step 2: run `npm test`.** Expected: fails. The eight `answers a JSON 404 to ...` cases and the `HEAD` test fail on the content type (`text/plain; charset=utf-8` instead of `application/json; charset=utf-8`). The plain-text cases already pass (they guard the present behaviour), as do all existing tests.

- [ ] **Step 3: implement.** In `src/web/app.ts`, replace

```ts
    default:
      return sendText(res, 404, 'Not found');
```

with

```ts
    default:
      if (path.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found' });
      return sendText(res, 404, 'Not found');
```

`path` is already the request target without its query string.

- [ ] **Step 4: run `npm test`.** Expected: passes, all tests.
- [ ] **Step 5: run `npm run build`.** Expected: passes.
- [ ] **Step 6: commit** `src/web/app.ts` and `test/app.test.ts` with the message `Answer unknown API routes with a JSON 404 (#29)`.

## Task 2: document the answer

Acceptance criteria: documents 1 to 4 (the spec's design asks for the sentence).

Files:
- Modify: `README.md` (section "Pages and API")

This is documentation only, so it has no failing test.

- [ ] **Step 1: add the sentence.** In `README.md`, directly after the route table (after the `GET /health` row and its following blank line), add this paragraph, followed by a blank line:

```markdown
An unmatched request under `/api/` (an unknown path or an unsupported method) gets status 404 with `{"error":"Not found"}`; any other unmatched request gets a plain-text `Not found`.
```

- [ ] **Step 2: run `npm test`.** Expected: passes.
- [ ] **Step 3: run `npm run build`.** Expected: passes.
- [ ] **Step 4: commit** `README.md` with the message `Document the JSON 404 for unmatched API requests (#29)`.

## Acceptance criteria coverage

| Criterion | Task | Proof |
|---|---|---|
| 1 GET unknown API paths | 1 | `answers a JSON 404 to GET ...` (four paths) |
| 2 POST, PUT, DELETE, HEAD | 1 | the `/api/nothing` cases and the `HEAD` test |
| 3 wrong method on a known API path | 1 | `answers a JSON 404 to DELETE /api/requests` |
| 4 outside `/api/` unchanged | 1 | `answers a plain-text 404 to ...` |
| 5 existing routes and tests | 1, 2 | `npm test` passes with the existing tests unchanged |
