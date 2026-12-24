# Plan: Show half days in the calendar (issue-44)

Tier: medium. Spec: `zforge-evidence/issue-44/spec.md`.

**Goal:** the calendar marks half days and leaves out declined requests.

**Architecture:** both rules live in `namesAway` (`src/leave/calendar.ts`), a plain function. The store already returns `dayPart` and `status`, so no query, route or view changes.

**Commands:** `npm test` and `npm run build` only. Dependencies are installed with `npm ci`.

**Constraints:** no migration, setting or dependency; `src/web/`, `src/db/`, the list page, the API and the CSV export stay as they are. The words are exactly `, morning` and `, afternoon`.

## Task 1: leave declined requests off the calendar (criterion 8)

Files: `test/calendar.test.ts`, `test/calendar-page.test.ts`, `src/leave/calendar.ts`.

1. Failing tests. In `test/calendar.test.ts`, add the import and replace the `leave` helper:

```ts
import type { DayPart } from '../src/leave/rules.js';

const leave = (
  personId: number,
  personName: string,
  startDate: string,
  endDate: string,
  dayPart: DayPart | null = null,
  status = 'approved',
) => ({ personId, personName, startDate, endDate, dayPart, status });
```

Add inside `describe('who is away', ...)`:

```ts
  it('leaves out declined requests and keeps pending and approved ones', () => {
    const requests = [
      leave(1, 'Asha', '2027-01-04', '2027-01-04', null, 'declined'),
      leave(2, 'Ben', '2027-01-04', '2027-01-04', null, 'pending'),
      leave(3, 'Cleo', '2027-01-04', '2027-01-04', null, 'approved'),
    ];
    expect(away(requests)).toEqual({ 4: ['Ben', 'Cleo'] });
  });
```

In `test/calendar-page.test.ts`, add inside `describe('calendar page', ...)` (person 6 is the seeded manager):

```ts
  it('leaves a declined request off the calendar and keeps it on the list', async () => {
    const { id } = store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.answerRequest(id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.flatMap((day) => day.names)).toEqual([]);
    expect((await get('/')).html).toContain('<td>declined</td>');
  });
```

2. Run `npm test`. Expected: the two new tests fail (the declined person is still named).
3. Implement in `src/leave/calendar.ts`: add `status: string;` to `Absence`, and replace the doc comment and the condition in `namesAway`:

```ts
/** The people away on a day, once each, in alphabetical order. Nobody at a weekend. Declined requests do not count. */
export function namesAway(day: Day, requests: Absence[]): string[] {
  if (isWeekend(day.weekday)) return [];
  const people = new Map<number, string>();
  for (const request of requests) {
    if (request.status !== 'declined' && request.startDate <= day.date && day.date <= request.endDate) {
      people.set(request.personId, request.personName);
    }
  }
  return [...people.values()].sort((a, b) => a.localeCompare(b, 'en'));
}
```

4. Run `npm test`: all pass. Run `npm run build`: passes.
5. Commit: `feat: leave declined requests off the calendar (issue-44)`

## Task 2: show half days (criteria 1 to 7)

Files: `test/calendar.test.ts`, `test/calendar-page.test.ts`, `src/leave/calendar.ts`.

Two half-day requests of one person on one day cannot be booked through the store (#86), so criteria 3, 4 and 5 are tested on the plain function.

1. Failing tests. Add inside `describe('who is away', ...)` in `test/calendar.test.ts`:

```ts
  const on4th = (dayPart: DayPart | null, status?: string) =>
    leave(1, 'Asha', '2027-01-04', '2027-01-04', dayPart, status);

  it.each(['morning', 'afternoon'] as const)('says which half for a %s request', (part) => {
    expect(away([on4th(part)])).toEqual({ 4: [`Asha, ${part}`] });
    expect(away([on4th(part), on4th(part, 'pending')])).toEqual({ 4: [`Asha, ${part}`] });
  });

  it('shows the name alone for both halves, in either order', () => {
    const requests = [on4th('morning'), on4th('afternoon', 'pending')];
    expect(away(requests)).toEqual({ 4: ['Asha'] });
    expect(away([...requests].reverse())).toEqual({ 4: ['Asha'] });
  });

  it('shows the name alone when a whole day covers a half day, in either order', () => {
    const requests = [leave(1, 'Asha', '2027-01-04', '2027-01-05'), on4th('morning')];
    expect(away(requests)).toEqual({ 4: ['Asha'], 5: ['Asha'] });
    expect(away([...requests].reverse())).toEqual({ 4: ['Asha'], 5: ['Asha'] });
  });

  it('does not let a declined request change how the others show', () => {
    expect(away([on4th('morning'), on4th('afternoon', 'declined')])).toEqual({ 4: ['Asha, morning'] });
    expect(away([on4th('afternoon'), on4th(null, 'declined')])).toEqual({ 4: ['Asha, afternoon'] });
  });

  it('orders people by name, not by the name with its half', () => {
    const requests = [
      leave(2, 'Al B', '2027-01-04', '2027-01-04'),
      leave(1, 'Al', '2027-01-04', '2027-01-04', 'morning'),
    ];
    expect(away(requests)).toEqual({ 4: ['Al, morning', 'Al B'] });
  });
```

Add inside `describe('calendar page', ...)` in `test/calendar-page.test.ts`:

```ts
  it('marks a half day, with a name holding HTML still shown as text', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<img src=x>');
    store.addRequest({ personId: 7, startDate: '2027-01-04', endDate: '2027-01-04', dayPart: 'morning' });
    store.addRequest({ personId: 1, startDate: '2027-01-05', endDate: '2027-01-05', dayPart: 'afternoon' });
    const { html } = await get('/calendar?month=2027-01');
    expect(html).not.toContain('<img');
    const days = daysIn(html);
    expect(days[3]?.names).toEqual(['&lt;img src=x&gt;, morning']);
    expect(days[4]?.names).toEqual(['Asha Verma, afternoon']);
  });
```

2. Run `npm test`. Expected: the tests that expect `, morning` or `, afternoon` fail; the both-halves and whole-day tests already pass and guard the change.
3. Implement in `src/leave/calendar.ts`. Add the import below the `./days.js` one:

```ts
import type { DayPart } from './rules.js';
```

Add to `Absence`:

```ts
  /** null for whole days. */
  dayPart: DayPart | null;
```

Replace `namesAway` and its doc comment:

```ts
/**
 * The people away on a day, once each, in alphabetical order of name. Nobody at a weekend. Declined requests do not
 * count. A person away for one half only gets ", morning" or ", afternoon" after the name.
 */
export function namesAway(day: Day, requests: Absence[]): string[] {
  if (isWeekend(day.weekday)) return [];
  const people = new Map<number, { name: string; parts: Set<DayPart | null> }>();
  for (const request of requests) {
    if (request.status === 'declined' || request.startDate > day.date || day.date > request.endDate) continue;
    const person = people.get(request.personId) ?? { name: request.personName, parts: new Set<DayPart | null>() };
    person.parts.add(request.dayPart);
    people.set(request.personId, person);
  }
  return [...people.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map(({ name, parts }) => {
      const [part] = parts;
      return parts.size === 1 && part ? `${name}, ${part}` : name;
    });
}
```

4. Run `npm test`: all pass, including the existing list page tests (criterion 7; no file of the list page changes). Run `npm run build`: passes.
5. Commit: `feat: show half days in the calendar (issue-44)`

## Task 3: README

File: `README.md`. Documentation only, so no new test.

1. Replace the `GET /calendar?month=` row of the "Pages and API" table with:

```
| `GET /calendar?month=` | who is away, one month as `YYYY-MM`; without `month`, the current month in UTC. Half a day shows as the name with `morning` or `afternoon`; declined requests are left out |
```

2. Run `npm test`: all pass. Run `npm run build`: passes.
3. Commit: `docs: say how the calendar shows half days (issue-44)`

## Criteria to tasks

| Criterion | Task and test |
|---|---|
| 1, 2 | 2: `says which half`, page test `marks a half day` |
| 3 | 2: `both halves, in either order` |
| 4 | 2: `a whole day covers a half day` |
| 5 | 2: `says which half` (two requests) |
| 6 | 2: `orders people by name`, page test `marks a half day` |
| 7 | 2: existing list page tests; no list page file changes |
| 8 | 1: both tests; 2: `does not let a declined request change` |
