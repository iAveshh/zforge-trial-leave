# Plan: let a person cancel their own pending request (issue-22)

Spec: `zforge-evidence/issue-22/spec.md`. Tier: medium. No migration (`status` is free text). No new dependency.

Each task: write the test, run `npm test` and see the new cases fail, implement, run `npm test` (passes) and `npm run build` (passes), commit.

## Acceptance criteria to tasks

| Criterion | Task |
|---|---|
| 1 button shown only on own pending requests | 5 |
| 2 button cancels and returns to `/` | 4 |
| 3 JSON route returns 200, GET shows `cancelled` | 3 |
| 4 403, 5 409, 6 404 on both routes | 1 (rule), 3, 4 |
| 7 415 and 400 on the JSON route | 3 |
| 8 a cancelled request cannot be answered | 1, 3, 4 |
| 9 its days are free again | 2 |
| 10 not on the calendar | 2 |
| 11 documentation | 6 |

## Task 1: the rule in the store

Files: `test/store.test.ts`, `src/db/store.ts`.

Test (append to `test/store.test.ts`):

```ts
describe('LeaveStore.cancelRequest', () => {
  const week = { startDate: '2027-01-04', endDate: '2027-01-08' };
  const setup = (personId = 2) => {
    const store = newStore();
    return { store, id: store.addRequest({ personId, ...week }).id };
  };
  const refusal = (action: () => unknown) => {
    try {
      action();
    } catch (error) {
      if (error instanceof DecisionError) return [error.status, error.message];
      throw error;
    }
    return undefined;
  };

  it.each([2, 6])('lets person %d cancel their own pending request', (personId) => {
    const { store, id } = setup(personId);
    expect(store.cancelRequest(id, personId)).toMatchObject({ id, status: 'cancelled' });
    expect(store.listRequests()).toMatchObject([{ id, status: 'cancelled' }]);
  });

  it.each([undefined, '2', 0, 1.5])('refuses the actor %j with 400', (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.cancelRequest(id, actorId))).toEqual([400, 'actorId must be a positive whole number']);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses an unknown request with 404', () => {
    expect(refusal(() => newStore().cancelRequest(999, 2))).toEqual([404, 'No such request']);
  });

  it.each([1, 6, 99])("refuses actor %d on another person's request with 403", (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.cancelRequest(id, actorId))).toEqual([403, 'You can only cancel your own request']);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['approved', 'declined', 'cancelled'])('refuses a request that is %s with 409', (status) => {
    const { store, id } = setup();
    if (status === 'cancelled') store.cancelRequest(id, 2);
    else store.answerRequest(id, status, 6);
    expect(refusal(() => store.cancelRequest(id, 2))).toEqual([409, 'Only a pending request can be cancelled']);
    expect(store.listRequests()).toMatchObject([{ status }]);
  });

  it('refuses an answer to a cancelled request with 409', () => {
    const { store, id } = setup();
    store.cancelRequest(id, 2);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toEqual([409, 'The request is already answered']);
    expect(store.listRequests()).toMatchObject([{ status: 'cancelled' }]);
  });
});
```

Run `npm test`: fails with `store.cancelRequest is not a function`.

Implementation, after `answerRequest` in `src/db/store.ts`:

```ts
  /** Cancels a person's own pending request. All the rules for cancelling are here. */
  cancelRequest(requestId: number, actorId: unknown): LeaveRequest {
    if (typeof actorId !== 'number' || !Number.isSafeInteger(actorId) || actorId < 1) {
      throw new DecisionError(400, 'actorId must be a positive whole number');
    }
    const found = this.getRequest(requestId);
    if (!found) throw new DecisionError(404, 'No such request');
    if (found.personId !== actorId) throw new DecisionError(403, 'You can only cancel your own request');
    const { changes } = this.db
      .prepare("UPDATE leave_requests SET status = 'cancelled' WHERE id = ? AND status = 'pending'")
      .run(requestId);
    if (Number(changes) === 0) throw new DecisionError(409, 'Only a pending request can be cancelled');
    return this.getRequest(requestId)!;
  }
```

In `src/leave/rules.ts`, change the comment on `DecisionError` to `/** A refused answer to or cancellation of a request. The status is the HTTP status; the message is shown to the user. */`.

Commit: `feat: let the store cancel a person's own pending request (#22)`

## Task 2: a cancelled request frees its days and leaves the calendar

Files: `test/store.test.ts`, `test/calendar-page.test.ts`, `src/db/store.ts`, `src/leave/calendar.ts`.

Tests. In `test/store.test.ts`, inside `describe('LeaveStore')` next to `accepts days of declined requests`:

```ts
  it('accepts days of cancelled requests', () => {
    const store = storeWithStatuses(['cancelled', '2027-01-04', '2027-01-08']);
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('still refuses days that another request holds beside a cancelled one', () => {
    const store = storeWithStatuses(
      ['cancelled', '2027-01-04', '2027-01-08'],
      ['pending', '2027-01-18', '2027-01-22'],
    );
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-18 to 2027-01-22',
    );
  });
```

In `test/calendar-page.test.ts`, inside `describe('calendar page')`:

```ts
  it('leaves out cancelled requests only', async () => {
    const day = { startDate: '2027-01-04', endDate: '2027-01-04' };
    store.cancelRequest(store.addRequest({ personId: 1, ...day }).id, 1);
    store.answerRequest(store.addRequest({ personId: 2, ...day }).id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.filter((d) => d.names.length > 0).map((d) => [d.label, d.names])).toEqual([['Mon 4', ['Ben Okafor']]]);
  });
```

Run `npm test`: the overlap and calendar cases fail.

Implementation in `src/db/store.ts`:
- `addRequest` query: replace `status <> 'declined'` with `status NOT IN ('declined', 'cancelled')`.
- `listRequestsBetween` (used only by the calendar):

```ts
  /** The requests, cancelled ones left out, with at least one date from first to last, both included. */
  listRequestsBetween(first: string, last: string): LeaveRequest[] {
    return this.db
      .prepare(
        `${SELECT_REQUESTS} WHERE r.status <> 'cancelled' AND r.start_date <= ? AND r.end_date >= ? ORDER BY r.start_date, r.id`,
      )
      .all(last, first)
      .map(toRequest);
  }
```

In `src/leave/calendar.ts`, change the last sentence of the `namesAway` comment from `Every status counts.` to `Every request given counts, whatever its status.`

Commit: `feat: free the days of a cancelled request and take it off the calendar (#22)`

## Task 3: the JSON route

Files: `test/app.test.ts`, `src/web/app.ts`.

Tests. Add `'/api/requests/1/cancel'` to the path list of `answers 413 to a body over 16 KB on %s`. Append:

```ts
describe('API cancellation', () => {
  const cancel = (id: number | string, body: string, type = 'application/json') =>
    request(`/api/requests/${id}/cancel`, { method: 'POST', body, headers: { 'content-type': type } });
  const owner = JSON.stringify({ actorId: 2 });
  const add = () => store.addRequest({ personId: 2, ...week }).id;

  it('cancels and returns the request', async () => {
    const id = add();
    const response = await cancel(id, owner);
    expect(response.status).toBe(200);
    const updated = await response.json();
    expect(updated).toMatchObject({ id, status: 'cancelled' });
    expect(await (await request(`/api/requests/${id}`)).json()).toEqual(updated);
  });

  it.each([1, 6, 99])('answers 403 to actor %d', async (actorId) => {
    const response = await cancel(add(), JSON.stringify({ actorId }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'You can only cancel your own request' });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['approved', 'declined', 'cancelled'])('answers 409 to a request that is %s', async (status) => {
    const id = add();
    if (status === 'cancelled') store.cancelRequest(id, 2);
    else store.answerRequest(id, status, 6);
    const response = await cancel(id, owner);
    expect(response.status).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status }]);
  });

  it.each(['999', '0', '-1', '1.5', 'abc', ''])('answers 404 to the id %j', async (id) => {
    const response = await cancel(id, owner);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'No such request' });
  });

  it.each(['', '{"actorId":', '7', 'null', '[]', '{}', '{"actorId":"2"}', '{"actorId":0}'])(
    'answers 400 to the body %j',
    async (body) => {
      const response = await cancel(add(), body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: expect.any(String) });
      expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
    },
  );

  it.each(['text/plain', 'application/x-www-form-urlencoded'])('answers 415 to the content type %s', async (type) => {
    expect((await cancel(add(), owner, type)).status).toBe(415);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('answers 415 without a content type', async () => {
    const id = add();
    const body = new TextEncoder().encode(owner);
    expect((await request(`/api/requests/${id}/cancel`, { method: 'POST', body })).status).toBe(415);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses to have a cancelled request answered', async () => {
    const id = add();
    await cancel(id, owner);
    const response = await request(`/api/requests/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'approved', actorId: 6 }),
      headers: { 'content-type': 'application/json' },
    });
    expect(response.status).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'cancelled' }]);
  });
});
```

Run `npm test`: the new cases fail with 404 from the unknown path.

Implementation in `src/web/app.ts`: change line 2 to `import type { LeaveRequest, LeaveStore, Person } from '../db/store.js';`, and replace `answerByApi` with a shared function, so both routes keep one order of checks:

```ts
/**
 * A JSON action on one request. The order of the checks: body size, content type, path id, body, then the store's
 * rules, which `act` applies.
 */
async function actByApi(
  req: IncomingMessage,
  res: ServerResponse,
  idText: string,
  act: (id: number, input: Record<string, unknown>) => LeaveRequest,
): Promise<void> {
  let body: string;
  try {
    body = await readBody(req);
  } catch (error) {
    if (!(error instanceof BodyTooLarge)) throw error;
    return sendJson(res, 413, { error: 'The request body is too large' });
  }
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
  try {
    return sendJson(res, 200, act(id, input as Record<string, unknown>));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendJson(res, error.status, { error: error.message });
  }
}
```

In `handle`, replace the `apiDecision` dispatch and add the cancel one:

```ts
  const apiDecision = /^\/api\/requests\/([^/]*)\/decision$/.exec(path);
  if (req.method === 'POST' && apiDecision) {
    return actByApi(req, res, apiDecision[1]!, (id, { decision, actorId }) => store.answerRequest(id, decision, actorId));
  }
  const apiCancel = /^\/api\/requests\/([^/]*)\/cancel$/.exec(path);
  if (req.method === 'POST' && apiCancel) {
    return actByApi(req, res, apiCancel[1]!, (id, { actorId }) => store.cancelRequest(id, actorId));
  }
```

Commit: `feat: add POST /api/requests/<id>/cancel (#22)`

## Task 4: the form route

Files: `test/app.test.ts`, `src/web/app.ts`.

Tests. Add `'/requests/1/cancel'` to the path list of the 413 test. Append:

```ts
describe('page cancellation', () => {
  const add = () => store.addRequest({ personId: 2, ...week }).id;
  const cancel = (id: number | string, cookie = 'act_as=2', fields: Record<string, string> = {}) =>
    postForm(`/requests/${id}/cancel`, fields, cookie);

  it('cancels and goes to the list, which still shows the request', async () => {
    const response = await cancel(add());
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(await (await request('/')).text()).toContain('<td>cancelled');
  });

  it.each(['act_as=6', ''])('takes the actor from the cookie %j, not the form', async (cookie) => {
    const response = await cancel(add(), cookie, { actorId: '2', personId: '2' });
    expect(response.status).toBe(403);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['approved', 'declined', 'cancelled'])('answers 409 to a request that is %s', async (status) => {
    const id = add();
    if (status === 'cancelled') store.cancelRequest(id, 2);
    else store.answerRequest(id, status, 6);
    const response = await cancel(id);
    expect(response.status).toBe(409);
    expect(await response.text()).toBe('Only a pending request can be cancelled');
    expect(store.listRequests()).toMatchObject([{ status }]);
  });

  it.each(['999', 'abc', '0'])('answers 404 to the id %j', async (id) => {
    const response = await cancel(id);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('No such request');
  });

  it('refuses to have a cancelled request answered', async () => {
    const id = add();
    await cancel(id);
    const response = await postForm(`/requests/${id}/decision`, { decision: 'approved' }, 'act_as=6');
    expect(response.status).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'cancelled' }]);
  });
});
```

Run `npm test`: the new cases fail with the plain `Not found` 404.

Implementation in `src/web/app.ts`, after `answerByPage`:

```ts
/** The actor is the person acted as. The form has no fields; the body is read for its size limit. */
async function cancelByPage(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
  await readBody(req);
  const id = toId(idText);
  if (Number.isNaN(id)) return sendText(res, 404, 'No such request');
  try {
    store.cancelRequest(id, currentPersonId(req, store.listPeople()));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendText(res, error.status, error.message);
  }
  return redirect(res, '/');
}
```

and in `handle`, after the `pageDecision` dispatch:

```ts
  const pageCancel = /^\/requests\/([^/]*)\/cancel$/.exec(path);
  if (req.method === 'POST' && pageCancel) return cancelByPage(store, req, res, pageCancel[1]!);
```

Commit: `feat: add the form route that cancels a request (#22)`

## Task 5: the Cancel button

Files: `test/app.test.ts`, `src/web/views.ts`.

Tests (append):

```ts
describe('cancel button', () => {
  const list = async (cookie: string) => (await request('/', { headers: { cookie } })).text();
  const actions = (html: string) => [...html.matchAll(/action="\/requests\/(\d+)\/cancel"/g)].map((m) => Number(m[1]));

  it('is shown on each own pending request only', async () => {
    const add = (personId: number, weeks: number) =>
      store.addRequest({ personId, startDate: monday(weeks), endDate: monday(weeks) }).id;
    const own = [add(2, 0), add(2, 1)];
    store.answerRequest(add(2, 2), 'approved', 6);
    store.answerRequest(add(2, 3), 'declined', 6);
    store.cancelRequest(add(2, 4), 2);
    add(3, 0);
    const html = await list('act_as=2');
    expect(actions(html)).toEqual(own);
    expect(html).toContain(
      `<button type="submit" aria-label="Cancel Ben Okafor, ${monday(0)} to ${monday(0)}">Cancel</button>`,
    );
  });

  it('is shown to a manager on their own request only', async () => {
    const own = store.addRequest({ personId: 6, ...week }).id;
    store.addRequest({ personId: 2, ...week });
    expect(actions(await list('act_as=6'))).toEqual([own]);
  });

  it('is shown to the first person before anyone has been picked', async () => {
    const own = store.addRequest({ personId: 1, ...week }).id;
    expect(actions(await list(''))).toEqual([own]);
  });
});
```

Run `npm test`: the new cases fail, no cancel form in the page.

Implementation in `src/web/views.ts`:

```ts
/** Says in a button's accessible name which request it acts on. */
const whichRequest = (request: LeaveRequest) => `${request.personName}, ${request.startDate} to ${request.endDate}`;
```

Use it in `decisionForm` (`const which = whichRequest(request);`) and add:

```ts
function cancelForm(request: LeaveRequest): string {
  const label = escapeHtml(`Cancel ${whichRequest(request)}`);
  return `
<form class="decide" method="post" action="/requests/${request.id}/cancel"><button type="submit" aria-label="${label}">Cancel</button></form>`;
}
```

In `requestListPage`, next to `canAnswer`:

```ts
  const canCancel = (request: LeaveRequest) => request.status === 'pending' && request.personId === currentPersonId;
```

and the status cell becomes:

```ts
<td>${escapeHtml(request.status)}${canAnswer(request) ? decisionForm(request) : ''}${canCancel(request) ? cancelForm(request) : ''}</td>
```

Commit: `feat: show a Cancel button on one's own pending requests (#22)`

## Task 6: documentation

Files: `README.md`, `docs/api.md`. Text only, so no failing test; verify with `npm test` and `npm run build` (both pass).

`README.md`:
- Opening paragraph: `people ask for leave and can cancel a request while it is pending, everyone sees the list of requests, and managers answer them.`
- Route table: after the page decision row add `| POST /requests/<id>/cancel | cancel your own pending request (the actor is the person acted as) |`; after the API decision row add `| POST /api/requests/<id>/cancel | the same as JSON: {"actorId": 1}, sent as application/json |` (with backticks as in the other rows).
- `GET /calendar?month=` row: `who is away, one month as YYYY-MM; cancelled requests are left out; without month, the current month in UTC`.
- Overlap sentence: `... with another request of the same person that is neither declined nor cancelled.`
- After the paragraph on managers: `A person can cancel their own pending request, with the Cancel button in the list or through the API. It stays in the list and the export with the status cancelled, no longer blocks its days and leaves the calendar. Approved and declined requests cannot be cancelled, a cancelled request cannot be answered, and a cancellation cannot be undone.`

`docs/api.md`:
- Errors table: the 403/404/409/415 row becomes `the decision or cancel route refuses the request; see the errors of [the decision route](#post-apirequestsiddecision) and [the cancel route](#post-apirequestsidcancel)`; the JSON 413 row becomes `the body sent to the decision or cancel route is over 16384 bytes`.
- Request object: add the cancel route to the list of routes that answer with request objects. `status`: `pending` for a new request, then `approved` or `declined` once a manager has answered it, or `cancelled` once the person has cancelled it.
- `POST /api/requests`, overlap cause: `a request of the same person that is neither declined nor cancelled`.
- New section before `## GET /health`:

````markdown
## POST /api/requests/&lt;id&gt;/cancel

A person cancels their own pending request. The request is kept with the status `cancelled`: it no longer blocks a new request for its days and is not shown on the calendar. It cannot be answered, and a cancellation cannot be undone.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `id` | path | yes | id of the request |
| `actorId` | body | yes | id of the person whose request it is; a number, the string `"1"` is refused |

The body is a JSON object, and the `Content-Type` header must be `application/json` (parameters such as a charset are allowed). Other fields in the object are ignored.

**Response fields** (200): the updated [request object](#the-request-object).

**Errors:**

The causes are checked in the order below. Only the first failure is reported.

| Status | Message | Cause |
|---|---|---|
| 413 | `The request body is too large` | the body is over 16384 bytes |
| 415 | `The content type must be application/json` | the `Content-Type` header is missing or names another type |
| 404 | `No such request` | `<id>` is not a positive whole number |
| 400 | `The body must be JSON` | the body is not valid JSON; an empty body counts |
| 400 | `The body must be a JSON object` | the JSON is not an object, for example an array, a number or `null` |
| 400 | `actorId must be a positive whole number` | `actorId` is missing, is not a number, or is not a positive whole number |
| 404 | `No such request` | no request has that id |
| 403 | `You can only cancel your own request` | the request belongs to someone else, whatever the role of `actorId`; an id that no person has owns no request |
| 409 | `Only a pending request can be cancelled` | the request is approved, declined or already cancelled |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl -X POST http://127.0.0.1:3000/api/requests/1/cancel -H "Content-Type: application/json" -d '{"actorId": 1}'
```

Status `200` (after the request in the `POST /api/requests` example was added to a new database):

```json
{
  "id": 1,
  "personId": 1,
  "personName": "Asha Verma",
  "startDate": "2027-01-04",
  "endDate": "2027-01-08",
  "dayPart": null,
  "note": "Moving house",
  "status": "cancelled",
  "createdAt": "2026-12-24T09:00:00Z",
  "days": 5
}
```
````

Commit: `docs: describe cancelling a request (#22)`
