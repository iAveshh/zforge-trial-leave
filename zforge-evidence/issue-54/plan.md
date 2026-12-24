# Plan: refuse leave that starts more than 7 days in the past (issue-54)

Spec: `zforge-evidence/issue-54/spec.md`. Tier: medium.

**Goal:** `checkRequest` refuses a start date more than 7 days before today (UTC), and no test depends on the real date.

**Approach:** one check and one constant in `src/leave/rules.ts`. The form and `POST /api/requests` already reach it through `LeaveStore.addRequest` and show its message with status 400. No route, schema or migration changes.

**Commands:** only `npm ci` (if `node_modules` is missing), `npm test` and `npm run build`. Each task ends with `npm test` passing and `npm run build` passing.

## Task 1: give the server test a fixed clock

Files: `test/server.test.ts`.

1. Failing test first. In "keeps requests over a stop with %s", replace the log expectation with one that needs the fixed time:

   ```ts
   await vi.waitFor(() => expect(first.output()).toMatch(/2027-01-04T12:00:00\.000Z POST \/api\/requests 201 \d+ms\n/));
   ```

2. Run `npm test`. Expected: the two cases of that test (`SIGTERM`, `SIGINT`) fail, because the log line carries the real time.
3. Implement, on the test side only. Add `pathToFileURL` to the `node:url` import. Above `start`, add:

   ```ts
   // Loaded into the server before it starts: the fixed dates the tests post must not age with the real clock.
   const fixedClock = `
     const Real = Date;
     const now = Real.parse('2027-01-04T12:00:00Z');
     globalThis.Date = class extends Real {
       constructor(...args) {
         super(...(args.length ? args : [now]));
       }
       static now() {
         return now;
       }
     };
   `;
   ```

   In `start`, write it to a temporary folder and preload it:

   ```ts
   const clock = join(tempFolder({ 'clock.mjs': fixedClock }), 'clock.mjs');
   const args = ['--import', pathToFileURL(clock).href, join(project, 'dist', 'server.js')];
   const child: ChildProcess = spawn(process.execPath, args, {
   ```

   The rest of the `spawn` options stay as they are.
4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `test: run the server test on a fixed clock`

## Task 2: give the store and calendar page tests fixed clocks

Files: `test/store.test.ts`, `test/calendar-page.test.ts`.

This task changes no behaviour, so it has no failing test of its own: these tests pass before and after. Without it they would fail once Task 3 is in (on 2026-12-24 the request starting 2026-12-01 is already more than 7 days old).

1. `test/store.test.ts`, "lists the requests that overlap a period": replace `const store = newStore();` with a clock on which 1 December 2026 is today, keeping the month and year boundaries:

   ```ts
   // The earliest request starts on 1 December 2026, so the clock must not be past 8 December.
   const store = new LeaveStore(openDatabase(':memory:', migrations).db, () => new Date('2026-12-01T12:00:00Z'));
   ```

2. `test/store.test.ts`, `storeWithStatuses`: `const store = new LeaveStore(db, today);`. The other `new LeaveStore(db)`, in "keeps and lists a saved request that now has no leave day", only lists and stays.
3. `test/calendar-page.test.ts`, `beforeEach`: `store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));` (earliest start in the file: 2026-12-31). The clock passed to `createApp` stays.
4. Search `test/` for `new LeaveStore(` and `addRequest`, and `test/` for requests posted to a server. Expected: every test that adds a request does so on an injected or preloaded clock, no later than 7 days after its earliest accepted start. `test/app.test.ts` and `test/rules.test.ts` already use 2027-01-04 (earliest start used: 2027-01-01) and need no change. `test/migrate.test.ts` only inserts with SQL and lists.
5. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
6. Commit: `test: give the store and calendar tests fixed clocks`

## Task 3: refuse a start more than 7 days back

Files: `test/rules.test.ts`, `test/store.test.ts`, `test/app.test.ts`, `src/leave/rules.ts`.

Covers criteria 1 to 7.

1. Failing tests first. In `test/rules.test.ts`, inside `describe('checkRequest', ...)` (`today` is 2027-01-04T12:00Z):

   ```ts
   const earlyMessage = 'Start date must be no earlier than 2026-12-28 (7 days before today)';

   it.each([
     ['7 days ago', '2026-12-28'],
     ['yesterday', '2027-01-03'],
     ['today', '2027-01-04'],
   ])('accepts a start %s', (_name, startDate) => {
     expect(() => checkRequest({ ...good, startDate }, today)).not.toThrow();
   });

   it('refuses a start 8 days ago, also when the leave ends after today', () => {
     expect(() => checkRequest({ ...good, startDate: '2026-12-27' }, today)).toThrow(new ValidationError(earlyMessage));
   });

   it('counts the 7 days from the UTC date, for half a day too', () => {
     const half = { personId: 1, startDate: '2026-12-28', endDate: '2026-12-28', dayPart: 'morning' };
     expect(() => checkRequest(half, new Date('2027-01-04T23:59:59Z'))).not.toThrow();
     expect(() => checkRequest(half, new Date('2027-01-05T00:00:00Z'))).toThrow(
       'Start date must be no earlier than 2026-12-29 (7 days before today)',
     );
   });

   it('reports an early start before an end that is before the start', () => {
     expect(() => checkRequest({ ...good, startDate: '2026-12-27', endDate: '2026-12-20' }, today)).toThrow(earlyMessage);
   });
   ```

   In `test/store.test.ts`, inside `describe('LeaveStore', ...)`:

   ```ts
   it('stores nothing for a start more than 7 days ago', () => {
     const store = newStore();
     expect(() => store.addRequest({ personId: 1, startDate: '2026-12-27', endDate: '2027-01-08' })).toThrow(
       'Start date must be no earlier than 2026-12-28 (7 days before today)',
     );
     expect(store.listRequests()).toEqual([]);
   });
   ```

   In `test/app.test.ts`, next to `tooLate` and `tooLateMessage`:

   ```ts
   const tooEarly = { startDate: '2026-12-27', endDate: '2027-01-08' };
   const tooEarlyMessage = 'Start date must be no earlier than 2026-12-28 (7 days before today)';
   ```

   In `describe('pages', ...)`:

   ```ts
   it('refuses a start too far back in the form and keeps the typed values', async () => {
     const response = await postForm('/requests', { ...tooEarly, note: 'Flu' });
     expect(response.status).toBe(400);
     const html = await response.text();
     expect(html).toContain(tooEarlyMessage);
     for (const value of [tooEarly.startDate, tooEarly.endDate, 'Flu']) expect(html).toContain(`value="${value}"`);
     expect(store.listRequests()).toEqual([]);
   });
   ```

   In `describe('API', ...)`:

   ```ts
   it('refuses a start too far back', async () => {
     const response = await postJson(JSON.stringify({ personId: 1, ...tooEarly }));
     expect(response.status).toBe(400);
     expect(await response.json()).toEqual({ error: tooEarlyMessage });
     expect(store.listRequests()).toEqual([]);
   });

   // Criterion 7: the limit is for new requests only.
   it('still lists, exports, shows and answers a stored request older than the limit', async () => {
     db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (2, ?, ?)').run(
       '2026-11-02',
       '2026-11-06',
     );
     const [stored] = store.listRequests();
     expect(await (await request('/api/requests')).json()).toEqual([stored]);
     expect(await (await request('/')).text()).toContain('datetime="2026-11-02"');
     expect(await (await request('/export.csv')).text()).toContain('"Ben Okafor",2026-11-02,2026-11-06');
     expect(await (await request('/calendar?month=2026-11')).text()).toContain('<li>Ben Okafor</li>');
     const answered = await request(`/api/requests/${stored!.id}/decision`, {
       method: 'POST',
       body: JSON.stringify({ decision: 'approved', actorId: 6 }),
       headers: { 'content-type': 'application/json' },
     });
     expect(answered.status).toBe(200);
   });
   ```

2. Run `npm test`. Expected: the new refusal tests fail (8 days ago, the UTC boundary, the order, the store, the form, the API). The acceptance cases and the stored-request test already pass; they guard against over-refusing.
3. Implement in `src/leave/rules.ts`. Next to `MAX_DAYS_AHEAD`:

   ```ts
   const MAX_DAYS_BEHIND = 7;
   ```

   In `checkRequest`, directly after the latest-start check and before the end-before-start check:

   ```ts
   const earliestStart = new Date(Date.parse(todayDate) - MAX_DAYS_BEHIND * DAY_MS).toISOString().slice(0, 10);
   if (startDate < earliestStart) {
     throw new ValidationError(`Start date must be no earlier than ${earliestStart} (${MAX_DAYS_BEHIND} days before today)`);
   }
   ```

4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: refuse leave that starts more than 7 days in the past`

## Task 4: document the rule

Files: `README.md`, `docs/api.md`.

Covers criterion 9. Documentation only, so there is no failing test.

1. `README.md`, the paragraph on request rules: replace "It can start at most 730 days after today (UTC)." with:

   > It can start at most 7 days before today and at most 730 days after today (UTC); an earlier start is refused with `Start date must be no earlier than <date> (7 days before today)`.

2. `docs/api.md`, `POST /api/requests`, the `startDate` field row:

   > | `startDate` | string | yes | first day, a real date as `YYYY-MM-DD`, at most 7 days before and at most 730 days after today (UTC) |

3. `docs/api.md`, the error table of the same route, a new row directly after the "no later than" row and before `End date must not be before the start date`:

   > | 400 | `Start date must be no earlier than <date> (7 days before today)` | `startDate` is more than 7 days before today (UTC); `<date>` is the earliest accepted start date |

4. Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.
5. Commit: `docs: describe the earliest start date`

## Criteria map

| Criterion | Task |
|---|---|
| 1 (7 days ago accepted) | 3 |
| 2 (8 days ago refused, nothing stored) | 3 |
| 3 (yesterday and today accepted) | 3 |
| 4 (UTC day boundary) | 3 |
| 5 (API 400 and message) | 3 |
| 6 (form 400, message, typed values) | 3 |
| 7 (stored older requests unchanged) | 3 |
| 8 (tests independent of the real date) | 1, 2 (checked by the search in Task 2, step 4; one `npm test` run cannot prove it) |
| 9 (README and API docs) | 4 |
