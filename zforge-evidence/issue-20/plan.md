# Plan: log one line for each HTTP request (issue-20)

Spec: `zforge-evidence/issue-20/spec.md`. Tier: medium. 3 tasks, in order; each leaves the tree green.

Project commands used: `npm test` and `npm run build`. No new dependency. `performance` is a Node global.

| Criterion | Task |
|---|---|
| 1 one line: time, method, path, status, ms | 1 |
| 2 standard output by default | 3 |
| 3 path without the query | 1 |
| 4 status sent (303, 400, 404, 413, 500) | 1 |
| 5 `GET /health` is silent | 1 |
| 6 marker text never logged | 1 |
| 7 closed before a response: `-` | 2 |

## Task 1: write the line

Files: `test/app.test.ts`, `src/web/app.ts`

### Failing tests first

In `test/app.test.ts`, add `vi` to the `vitest` import. Add `let lines: string[];` next to the other `let`s. In `beforeEach`, replace `server = createApp(store);` with:

```ts
  lines = [];
  server = createApp(store, (line) => lines.push(line));
```

Make `vi.restoreAllMocks();` the first statement of `afterEach`.

Add before `describe('escapeHtml', ...)`:

```ts
describe('request log', () => {
  /** The line is written when the response closes, which can be after the client has it. */
  const logged = async (count: number) => {
    await vi.waitFor(() => expect(lines).toHaveLength(count));
    return lines;
  };
  /** A line without its time and duration. */
  const what = (line: string) => line.split(' ').slice(1, -1).join(' ');

  it('writes time, method, path, status and milliseconds', async () => {
    const before = Date.now();
    await request('/api/people');
    const [line] = await logged(1);
    const after = Date.now();
    expect(line).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z GET \/api\/people 200 \d+ms$/);
    const time = Date.parse(line!.split(' ')[0]!);
    expect(time).toBeGreaterThanOrEqual(before);
    expect(time).toBeLessThanOrEqual(after);
  });

  it('leaves the query out of the path', async () => {
    await request('/api/requests?personId=2');
    expect((await logged(1)).map(what)).toEqual(['GET /api/requests 200']);
  });

  it('logs the status that was sent', async () => {
    await postForm('/act-as', { personId: '6' });
    await request('/api/requests?personId=abc');
    await request('/nothing');
    await request('/requests', { method: 'POST', body: 'x'.repeat(16 * 1024 + 1) });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(store, 'listPeople').mockImplementation(() => {
      throw new Error('broken');
    });
    await request('/api/people');
    expect((await logged(5)).map(what)).toEqual([
      'POST /act-as 303',
      'GET /api/requests 400',
      'GET /nothing 404',
      'POST /requests 413',
      'GET /api/people 500',
    ]);
  });

  it('leaves out GET /health only', async () => {
    await request('/health');
    await request('/health?from=monitor');
    await request('/health', { method: 'POST' });
    expect((await logged(1)).map(what)).toEqual(['POST /health 404']);
  });

  it('keeps what was typed out of the log', async () => {
    const marker = 'MARKER7f3a';
    const cookie = `act_as=1; note=${marker}`;
    await postForm(`/requests?note=${marker}`, { startDate: marker, endDate: marker, note: marker }, cookie);
    await postForm('/act-as', { personId: marker }, cookie);
    await postJson(JSON.stringify({ personId: 1, startDate: marker, endDate: marker, note: marker }));
    await postJson(`{"note": "${marker}`);
    await request(`/api/requests?personId=${marker}`, { headers: { cookie } });
    expect((await logged(5)).join('\n')).not.toContain(marker);
  });
});
```

Run `npm test`. Expected: the five new tests fail (no line is collected); the others pass.

### Implementation

In `src/web/app.ts`, add below `toId`:

```ts
/** The request target up to the first `?`. Routing and the log both use it. */
const pathOf = (req: IncomingMessage) => (req.url ?? '').split('?', 1)[0]!;

/** Writes one line when the response closes. Only the method and the path are read from the request. */
function logRequest(req: IncomingMessage, res: ServerResponse, log: (line: string) => void): void {
  const path = pathOf(req);
  const { method } = req;
  if (method === 'GET' && path === '/health') return;
  const time = new Date().toISOString();
  const started = performance.now();
  res.once('close', () => {
    log(`${time} ${method} ${path} ${res.statusCode} ${Math.round(performance.now() - started)}ms`);
  });
}
```

In `handle`, replace the first line with:

```ts
  const path = pathOf(req);
  const query = (req.url ?? '').split('?').slice(1);
```

Change `createApp` to take the function and call `logRequest` first. The default does nothing until Task 3.

```ts
export function createApp(store: LeaveStore, log: (line: string) => void = () => {}): Server {
  return createServer((req, res) => {
    logRequest(req, res, log);
    handle(store, req, res).catch((error: unknown) => {
```

The rest of the `catch` block stays as it is.

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Log one line for each HTTP request`

## Task 2: `-` when no response was started

Files: `test/app.test.ts`, `src/web/app.ts`

### Failing test first

In `test/app.test.ts`, add `import { request as httpRequest } from 'node:http';` above the `node:net` import. Add inside `describe('request log', ...)`:

```ts
  it('logs - as the status when the client leaves before an answer', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = httpRequest(`${base}/api/requests`, { method: 'POST', headers: { 'content-length': '100' } });
    client.on('error', () => {});
    server.once('request', () => client.destroy());
    client.write('{"personId":');
    await vi.waitFor(() => expect(errors).toHaveBeenCalled());
    expect((await logged(1)).map(what)).toEqual(['POST /api/requests -']);
  });
```

Run `npm test`. Expected: this test fails, the line says `POST /api/requests 200`.

### Implementation

In `logRequest`, read `res.headersSent` inside the `close` listener:

```ts
  res.once('close', () => {
    // statusCode is 200 until something else is set, so it says nothing if no response was started.
    const status = res.headersSent ? res.statusCode : '-';
    log(`${time} ${method} ${path} ${status} ${Math.round(performance.now() - started)}ms`);
  });
```

The `catch` handler in `createApp` calls `sendText(res, 500, ...)` for the aborted body, which sets `headersSent`. The test proves the `close` listener runs before that. If it reports `500` instead of `-`, do not weaken the test: the status must be `-`.

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Log "-" for a request closed before a response`

## Task 3: standard output by default, and the README note

Files: `test/server.test.ts`, `src/web/app.ts`, `README.md`

### Failing test first

In `test/server.test.ts`, in `keeps requests over a stop with %s`, add after `expect(added.status).toBe(201);`:

```ts
    await vi.waitFor(() => expect(first.output()).toMatch(/Z POST \/api\/requests 201 \d+ms\n/));
```

Run `npm test`. Expected: both cases of this test fail, the output has no request line.

### Implementation

In `src/web/app.ts`, change the signature of `createApp` to:

```ts
export function createApp(store: LeaveStore, log: (line: string) => void = console.log): Server {
```

`src/server.ts` needs no change.

In `README.md`, add before `## Folders`:

```markdown
## Request log

The server writes one line to standard output for each request: the time it arrived (UTC), method, path, status and duration.

    2027-01-04T09:00:00.000Z GET /api/requests 200 3ms

The status is `-` if the connection closed before a response was started. `GET /health` is not logged.

The query, headers, cookies and body are not logged. The path is logged as sent, so text typed into a URL appears in the log.
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `Write the request log to standard output and describe it`
