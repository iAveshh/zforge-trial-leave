# Plan: let managers approve or decline a request (issue-10, #10)

**Goal:** a manager can answer a pending request from the list page and through the JSON API.

**Architecture:** `LeaveStore.answerRequest` holds all decision rules and throws `DecisionError` with the HTTP status. Two routes in `src/web/app.ts` call it. The list page gives a manager a small form in the Status cell. No migration and no new dependency.

**Commands:** only `npm test` and `npm run build` (`npm ci` first if `node_modules` is missing). Every task ends with both passing. No formatting step.

**Style:** ES modules, imports end in `.js`, strict TypeScript.

## Task 1: the rules in the store (AC 6-11)

Files: `test/store.test.ts`, `src/leave/rules.ts`, `src/db/store.ts`.

1. Failing tests. In `test/store.test.ts` change the rules import to `import { DecisionError, ValidationError } from '../src/leave/rules.js';` and add:

```ts
describe('LeaveStore.answerRequest', () => {
  const week = { startDate: '2027-01-04', endDate: '2027-01-08' };
  const setup = (personId = 2) => {
    const store = newStore();
    return { store, id: store.addRequest({ personId, ...week }).id };
  };
  const refusal = (answer: () => unknown) => {
    try {
      answer();
    } catch (error) {
      if (error instanceof DecisionError) return error.status;
      throw error;
    }
    return undefined;
  };

  it.each(['approved', 'declined'])('lets a manager set %s', (decision) => {
    const { store, id } = setup();
    expect(store.answerRequest(id, decision, 6)).toMatchObject({ id, status: decision });
    expect(store.listRequests()).toMatchObject([{ status: decision }]);
  });

  it.each([
    ['an unknown decision', 'pending', 6],
    ['no decision', undefined, 6],
    ['no actor', 'approved', undefined],
    ['a text actor', 'approved', '6'],
    ['actor zero', 'approved', 0],
    ['a fraction as actor', 'approved', 1.5],
  ])('refuses %s with 400', (_name, decision, actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.answerRequest(id, decision, actorId))).toBe(400);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([1, 99])('refuses actor %d, not a manager, with 403', (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.answerRequest(id, 'approved', actorId))).toBe(403);
    expect(refusal(() => store.answerRequest(999, 'approved', actorId))).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses an unknown request with 404', () => {
    expect(refusal(() => newStore().answerRequest(999, 'approved', 6))).toBe(404);
  });

  it("refuses the manager's own request with 403", () => {
    const { store, id } = setup(6);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses a second answer with 409 and keeps the first', () => {
    const { store, id } = setup();
    store.answerRequest(id, 'declined', 6);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'declined' }]);
  });
});
```

2. Run `npm test`. Expected: the new tests fail (`answerRequest is not a function`).
3. In `src/leave/rules.ts`, after `ValidationError`, add:

```ts
/** A refused answer to a request. The status is the HTTP status; the message is shown to the user. */
export class DecisionError extends Error {
  override name = 'DecisionError';
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
```

In `src/db/store.ts` import `DecisionError` with the existing rules imports and add to `LeaveStore`. The order of the checks is the order in the spec. The status is checked only by the conditional `UPDATE`.

```ts
  /** Approves or declines a pending request. All the rules for answering are here. */
  answerRequest(requestId: number, decision: unknown, actorId: unknown): LeaveRequest {
    if (decision !== 'approved' && decision !== 'declined') {
      throw new DecisionError(400, 'The decision must be approved or declined');
    }
    if (typeof actorId !== 'number' || !Number.isSafeInteger(actorId) || actorId < 1) {
      throw new DecisionError(400, 'actorId must be a positive whole number');
    }
    if (this.getPerson(actorId)?.role !== 'manager') {
      throw new DecisionError(403, 'Only a manager can answer a request');
    }
    const find = this.db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`);
    const row = find.get(requestId);
    if (!row) throw new DecisionError(404, 'No such request');
    if (Number(row.person_id) === actorId) {
      throw new DecisionError(403, 'You cannot answer your own request');
    }
    const { changes } = this.db
      .prepare("UPDATE leave_requests SET status = ? WHERE id = ? AND status = 'pending'")
      .run(decision, requestId);
    if (Number(changes) === 0) throw new DecisionError(409, 'The request is already answered');
    return toRequest(find.get(requestId)!);
  }
```

4. Run `npm test` (passes) and `npm run build` (passes).
5. Commit: `feat: add the rules for answering a leave request`

## Task 2: the API route (AC 6-11, 13, 14)

Files: `test/app.test.ts`, `src/web/app.ts`.

1. Failing tests. Add to `test/app.test.ts`:

```ts
describe('API decisions', () => {
  const decide = (id: number | string, body: string, type = 'application/json') =>
    request(`/api/requests/${id}/decision`, { method: 'POST', body, headers: { 'content-type': type } });
  const approve = JSON.stringify({ decision: 'approved', actorId: 6 });
  const add = (personId = 2) => store.addRequest({ personId, ...week }).id;

  it.each(['approved', 'declined'])('sets %s and returns the request', async (decision) => {
    const id = add();
    const response = await decide(id, JSON.stringify({ decision, actorId: 6 }));
    expect(response.status).toBe(200);
    const updated = await response.json();
    expect(updated).toMatchObject({ id, status: decision });
    expect(await (await request('/api/requests')).json()).toEqual([updated]);
  });

  it('accepts a charset on the content type', async () => {
    expect((await decide(add(), approve, 'Application/JSON; charset=utf-8')).status).toBe(200);
  });

  it.each([
    ['not JSON', '{"decision":'],
    ['empty', ''],
    ['a number', '7'],
    ['null', 'null'],
    ['an array', '[]'],
    ['a wrong decision', JSON.stringify({ decision: 'maybe', actorId: 6 })],
    ['without actorId', JSON.stringify({ decision: 'approved' })],
    ['with a text actorId', JSON.stringify({ decision: 'approved', actorId: '6' })],
  ])('answers 400 to a body that is %s', async (_name, body) => {
    const response = await decide(add(), body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([1, 99])('answers 403 to actor %d', async (actorId) => {
    const response = await decide(add(), JSON.stringify({ decision: 'approved', actorId }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it("answers 403 to the manager's own request", async () => {
    expect((await decide(add(6), approve)).status).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('answers 409 to a second answer and keeps the first', async () => {
    const id = add();
    await decide(id, approve);
    const response = await decide(id, JSON.stringify({ decision: 'declined', actorId: 6 }));
    expect(response.status).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'approved' }]);
  });

  it.each(['999', '0', '-1', '1.5', 'abc', ''])('answers 404 to the id %j', async (id) => {
    const response = await decide(id, approve);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'application/jsonx'])(
    'answers 415 to the content type %s',
    async (type) => {
      expect((await decide(add(), approve, type)).status).toBe(415);
      expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
    },
  );

  it('answers 415 without a content type', async () => {
    const id = add();
    const body = new TextEncoder().encode(approve);
    expect((await request(`/api/requests/${id}/decision`, { method: 'POST', body })).status).toBe(415);
  });
});
```

Also add `'/api/requests/1/decision'` to the list of paths in the existing `answers 413 to a body over 16 KB on %s` test.

2. Run `npm test`. Expected: the new tests fail with 404 instead of the expected status.
3. In `src/web/app.ts` change the rules import to `import { DecisionError, ValidationError } from '../leave/rules.js';`. Add above `handle`:

```ts
/** The order of the checks: body size, content type, path id, body, then the store's rules. */
async function answerByApi(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
  const body = await readBody(req);
  const type = (req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
  // Another website cannot send this type from a visitor's browser without a CORS preflight.
  if (type !== 'application/json') return sendJson(res, 415, { error: 'The content type must be application/json' });
  const id = toId(idText);
  if (Number.isNaN(id)) return sendJson(res, 404, { error: 'No such request' });
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return sendJson(res, 400, { error: 'The body must be JSON' });
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return sendJson(res, 400, { error: 'The body must be a JSON object' });
  }
  const { decision, actorId } = input as Record<string, unknown>;
  try {
    return sendJson(res, 200, store.answerRequest(id, decision, actorId));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendJson(res, error.status, { error: error.message });
  }
}
```

In `handle`, after `path` is read and before the `switch`:

```ts
  const apiDecision = /^\/api\/requests\/([^/]*)\/decision$/.exec(path);
  if (req.method === 'POST' && apiDecision) return answerByApi(store, req, res, apiDecision[1]!);
```

4. Run `npm test` (passes) and `npm run build` (passes).
5. Commit: `feat: answer a leave request through the API`

## Task 3: the page route (AC 5, 10, 12, 14, 15)

Files: `test/app.test.ts`, `src/web/app.ts`.

1. Failing tests. Add to `test/app.test.ts`:

```ts
describe('page decisions', () => {
  const add = (personId = 2) => store.addRequest({ personId, ...week }).id;
  const answer = (id: number | string, fields: Record<string, string>, cookie = 'act_as=6') =>
    postForm(`/requests/${id}/decision`, fields, cookie);

  it.each(['approved', 'declined'])('sets %s and goes to the list', async (decision) => {
    const response = await answer(add(), { decision });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(await (await request('/')).text()).toContain(`<td>${decision}`);
    expect(await (await request('/api/requests')).json()).toMatchObject([{ status: decision }]);
  });

  it.each(['act_as=1', ''])('takes the actor from the cookie %j, not the form', async (cookie) => {
    const response = await answer(add(), { decision: 'approved', actorId: '6', personId: '6' }, cookie);
    expect(response.status).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([
    ['a wrong decision', 2, { decision: 'maybe' }, 400],
    ['no decision', 2, {} as Record<string, string>, 400],
    ["the manager's own request", 6, { decision: 'approved' }, 403],
  ])('refuses %s', async (_name, personId, fields, status) => {
    const response = await answer(add(personId), fields);
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).not.toBe('');
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['999', 'abc', '0'])('answers 404 to the id %j', async (id) => {
    const response = await answer(id, { decision: 'approved' });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('answers 409 to a second answer and keeps the first', async () => {
    const id = add();
    await answer(id, { decision: 'approved' });
    const response = await answer(id, { decision: 'declined' });
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(store.listRequests()).toMatchObject([{ status: 'approved' }]);
  });
});
```

Also add `'/requests/1/decision'` to the list of paths in the 413 test.

2. Run `npm test`. Expected: the new tests fail with 404 instead of the expected status.
3. In `src/web/app.ts` add above `handle`:

```ts
/** The actor is the person acted as, never a form field. */
async function answerByPage(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
  const form = await readForm(req);
  const id = toId(idText);
  if (Number.isNaN(id)) return sendText(res, 404, 'No such request');
  try {
    store.answerRequest(id, form.get('decision'), currentPersonId(req, store));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendText(res, error.status, error.message);
  }
  return redirect(res, '/');
}
```

In `handle`, next to the API match:

```ts
  const pageDecision = /^\/requests\/([^/]*)\/decision$/.exec(path);
  if (req.method === 'POST' && pageDecision) return answerByPage(store, req, res, pageDecision[1]!);
```

4. Run `npm test` (passes) and `npm run build` (passes).
5. Commit: `feat: answer a leave request from a form post`

## Task 4: the buttons on the list page (AC 1-5, 16, 17)

Files: `test/app.test.ts`, `src/web/views.ts`, `src/web/html.ts`.

The form goes in the Status cell, under `pending`, not in a new column: a fifth column would squeeze the names at 375 pixels.

1. Failing tests. Add to `test/app.test.ts`:

```ts
describe('decision buttons', () => {
  const list = async (personId: number) =>
    (await request('/', { headers: { cookie: `act_as=${personId}` } })).text();

  it("shows a manager both buttons for another person's pending request", async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const html = await list(6);
    expect(html).toContain(`<form class="decide" method="post" action="/requests/${id}/decision">`);
    for (const [value, label] of [['approved', 'Approve'], ['declined', 'Decline']]) {
      expect(html).toContain(
        `<button type="submit" name="decision" value="${value}" aria-label="${label} Ben Okafor, 2027-01-04 to 2027-01-08">${label}</button>`,
      );
    }
  });

  it('shows an employee no button', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await list(1);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td>pending</td>');
  });

  it('shows no button for an answered request', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    store.answerRequest(id, 'approved', 6);
    const html = await list(6);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td>approved</td>');
  });

  it('shows a manager no button for their own request', async () => {
    store.addRequest({ personId: 6, ...week });
    expect(await list(6)).not.toContain('name="decision"');
  });

  it('escapes the name in the button label', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('"><img>');
    store.addRequest({ personId: 7, ...week });
    const html = await list(6);
    expect(html).not.toContain('<img>');
    expect(html).toContain('aria-label="Approve &quot;&gt;&lt;img&gt;, 2027-01-04 to 2027-01-08"');
  });

  it('lets the buttons wrap inside the table', async () => {
    expect(await list(6)).toContain('form.decide { display: flex; flex-wrap: wrap;');
  });
});
```

2. Run `npm test`. Expected: the tests that expect buttons, labels or the CSS rule fail.
3. In `src/web/views.ts` add above `requestListPage`:

```ts
function decisionForm(request: LeaveRequest): string {
  const which = `${request.personName}, ${request.startDate} to ${request.endDate}`;
  const button = (value: string, label: string) =>
    `<button type="submit" name="decision" value="${value}" aria-label="${escapeHtml(`${label} ${which}`)}">${label}</button>`;
  return `
<form class="decide" method="post" action="/requests/${request.id}/decision">${button('approved', 'Approve')}${button('declined', 'Decline')}</form>`;
}
```

At the start of `requestListPage` add:

```ts
  const isManager = people.find((person) => person.id === currentPersonId)?.role === 'manager';
  const canAnswer = (request: LeaveRequest) =>
    isManager && request.status === 'pending' && request.personId !== currentPersonId;
```

and replace the status cell with:

```ts
<td>${escapeHtml(request.status)}${canAnswer(request) ? decisionForm(request) : ''}</td>
```

This only decides what is shown; the store still enforces every rule.

In `STYLES` in `src/web/html.ts`, after the `form.picker` line add:

```css
  form.decide { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.25rem; }
```

4. Run `npm test` (passes) and `npm run build` (passes).
5. Commit: `feat: show Approve and Decline buttons to managers`

## Task 5: documentation (AC 18)

Files: `README.md`. No test: it is prose only.

1. In the first paragraph, change `people ask for leave, everyone sees the list of requests.` to `people ask for leave, everyone sees the list of requests, and managers answer them.`
2. In the "Pages and API" table add after the `POST /act-as` row and the `POST /api/requests` row respectively:

```markdown
| `POST /requests/<id>/decision` | a manager approves or declines (form field `decision`; the actor is the person acted as) |
| `POST /api/requests/<id>/decision` | the same as JSON: `{"decision": "approved", "actorId": 6}`, sent as `application/json` |
```

3. After the paragraph below the table add: `Managers answer requests: a pending request becomes approved or declined. Nobody can answer their own request, and an answer cannot be changed.`
4. Run `npm test` (passes) and `npm run build` (passes).
5. Commit: `docs: describe answering leave requests`

## Coverage

| Criterion | Task |
|---|---|
| 1-4, 16, 17 | 4 |
| 5 | 3, 4 |
| 6-9, 11 | 1, 2 |
| 10 | 1, 2, 3 |
| 12, 15 | 3 |
| 13 | 2 |
| 14 | 2, 3 |
| 18 | 5 |

AC 17 is tested only through the CSS rule; the layout at 375 pixels is judged from it.
