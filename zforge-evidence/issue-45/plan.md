# Plan: offer the leave as a calendar feed (issue-45, #45)

Spec: `zforge-evidence/issue-45/spec.md`. Tier: medium.

**Goal:** `GET /leave.ics` gives every leave request as an iCalendar (RFC 5545) file.

**Architecture:** a pure function `toCalendar(requests)` in `src/leave/calendar.ts` builds the text; one route in `src/web/app.ts` serves it. No schema change, migration or dependency.

**Commands (the only ones used):** `npm test`, `npm run build`. If dependencies are missing, run `npm ci` first. Run the two commands at the end of every task; both must pass before the commit.

## Task 1: events and calendar frame (criteria 2, 3, 4, 7, 8; part of 1)

Files: create `test/calendar.test.ts`, create `src/leave/calendar.ts`.

1. Write the failing test, `test/calendar.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type CalendarRequest, toCalendar } from '../src/leave/calendar.js';

const request = (fields: Partial<CalendarRequest> = {}): CalendarRequest => ({
  id: 7,
  personName: 'Asha Verma',
  startDate: '2027-01-04',
  endDate: '2027-01-08',
  createdAt: '2026-12-24T09:05:06Z',
  ...fields,
});

describe('toCalendar', () => {
  it('writes one all-day event inside the calendar, every line ending with CRLF', () => {
    expect(toCalendar([request()])).toBe(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Leave planner//Leave planner//EN',
        'BEGIN:VEVENT',
        'UID:leave-7@leave-planner',
        'DTSTAMP:20261224T090506Z',
        'DTSTART;VALUE=DATE:20270104',
        'DTEND;VALUE=DATE:20270109',
        'SUMMARY:Asha Verma',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    );
  });

  it('keeps one event per request, in the order of the list', () => {
    const body = toCalendar([request({ id: 2 }), request({ id: 1 })]);
    expect(body.match(/^UID:.*(?=\r$)/gm)).toEqual(['UID:leave-2@leave-planner', 'UID:leave-1@leave-planner']);
    expect(body.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(2);
  });

  it('writes a calendar without events for no requests', () => {
    expect(toCalendar([])).toBe(
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Leave planner//Leave planner//EN\r\nEND:VCALENDAR\r\n',
    );
  });

  it.each([
    ['a month end', '2027-01-31', '20270201'],
    ['a year end', '2027-12-31', '20280101'],
    ['the day before 29 February', '2028-02-28', '20280229'],
    ['29 February', '2028-02-29', '20280301'],
  ])('ends the day after the last day across %s', (_name, endDate, expected) => {
    const body = toCalendar([request({ startDate: endDate, endDate })]);
    expect(body).toContain(`\r\nDTEND;VALUE=DATE:${expected}\r\n`);
  });

  it('gives a duration to an event ending on the last date there is', () => {
    const body = toCalendar([request({ startDate: '9999-12-27', endDate: '9999-12-31' })]);
    expect(body).toContain('\r\nDTSTART;VALUE=DATE:99991227\r\nDURATION:P5D\r\n');
    expect(body).not.toContain('DTEND');
  });
});
```

2. Run `npm test`. Expected: fails, `../src/leave/calendar.js` cannot be found.
3. Implement, `src/leave/calendar.ts`:

```ts
// The leave as iCalendar (RFC 5545) text. Dates are read and counted in UTC only.

const DAY_MS = 24 * 60 * 60 * 1000;
/** Its next day does not fit in a four-digit year. */
const LAST_DATE = '9999-12-31';

export interface CalendarRequest {
  id: number;
  personName: string;
  startDate: string;
  endDate: string;
  createdAt: string;
}

/** An ISO date or time without its separators, as iCalendar writes it. */
const compact = (iso: string) => iso.replace(/[-:]/g, '');

/** An all-day event ends before its DTEND, so that is the day after the last day of leave. */
function eventEnd(start: string, end: string): string {
  if (end === LAST_DATE) return `DURATION:P${(Date.parse(end) - Date.parse(start)) / DAY_MS + 1}D`;
  return `DTEND;VALUE=DATE:${compact(new Date(Date.parse(end) + DAY_MS).toISOString().slice(0, 10))}`;
}

function toEvent(request: CalendarRequest): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:leave-${request.id}@leave-planner`,
    `DTSTAMP:${compact(request.createdAt)}`,
    `DTSTART;VALUE=DATE:${compact(request.startDate)}`,
    eventEnd(request.startDate, request.endDate),
    `SUMMARY:${request.personName}`,
    'END:VEVENT',
  ];
}

export function toCalendar(requests: CalendarRequest[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Leave planner//Leave planner//EN',
    ...requests.flatMap(toEvent),
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${line}\r\n`).join('');
}
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Build the leave as iCalendar text (issue-45)`

## Task 2: escape the name (criterion 5)

Files: `test/calendar.test.ts`, `src/leave/calendar.ts`.

1. Add the failing tests inside `describe('toCalendar', ...)`:

```ts
  it('escapes backslashes, semicolons, commas and every kind of line break in a name', () => {
    const body = toCalendar([request({ personName: 'a\\b;c,d\r\ne\rf\ng' })]);
    expect(body).toContain('\r\nSUMMARY:a\\\\b\\;c\\,d\\ne\\nf\\ng\r\n');
  });

  it('removes other control characters but keeps tabs', () => {
    const body = toCalendar([request({ personName: 'a\u0000b\u0007c\td\u000be\u001ff\u007fg' })]);
    expect(body).toContain('\r\nSUMMARY:abc\tdefg\r\n');
  });

  it('does not let a name add a property or an event', () => {
    const body = toCalendar([request({ personName: 'Eve\r\nEND:VEVENT\r\nBEGIN:VEVENT' })]);
    expect(body).toContain('\r\nSUMMARY:Eve\\nEND:VEVENT\\nBEGIN:VEVENT\r\n');
    expect(body.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(1);
    expect(body.match(/^END:VEVENT\r$/gm)).toHaveLength(1);
  });
```

2. Run `npm test`. Expected: the three new tests fail.
3. Implement: add above `toEvent`, and use `` `SUMMARY:${escapeText(request.personName)}` `` in it.

```ts
/** A text value: backslash first so it is not escaped twice; control characters other than tab may not appear. */
function escapeText(text: string): string {
  return text
    .replace(/[\\;,]/g, '\\$&')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
}
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Escape names in the calendar feed (issue-45)`

## Task 3: fold long lines (criterion 6)

Files: `test/calendar.test.ts`, `src/leave/calendar.ts`.

1. Add the failing tests inside `describe('toCalendar', ...)`:

```ts
  it('leaves a line of 75 octets whole', () => {
    const body = toCalendar([request({ personName: 'x'.repeat(67) })]);
    expect(body).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n`);
  });

  it('folds a longer line into lines of at most 75 octets, the space included', () => {
    const body = toCalendar([request({ personName: 'x'.repeat(200) })]);
    expect(body).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n ${'x'.repeat(74)}\r\n ${'x'.repeat(59)}\r\n`);
  });

  it.each(['é', '€', '🌴'])('never splits the character %s', (character) => {
    for (const prefix of ['', 'a', 'ab', 'abc']) {
      const name = prefix + character.repeat(80);
      const body = toCalendar([request({ personName: name })]);
      for (const line of body.split('\r\n')) {
        expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
        // Half of a surrogate pair does not survive the round trip through UTF-8.
        expect(Buffer.from(line).toString()).toBe(line);
      }
      expect(body.replace(/\r\n /g, '')).toContain(`\r\nSUMMARY:${name}\r\n`);
    }
  });
```

2. Run `npm test`. Expected: the folding and character tests fail; the 75-octet test already passes.
3. Implement: add above `toCalendar`, and end `toCalendar` with `` return lines.map((line) => `${fold(line)}\r\n`).join(''); ``.

```ts
const MAX_LINE_OCTETS = 75;

/** Splits a long line between characters; each further line starts with a space, which counts. */
function fold(line: string): string {
  let folded = '';
  let octets = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (octets + size > MAX_LINE_OCTETS) {
      folded += '\r\n ';
      octets = 1;
    }
    folded += character;
    octets += size;
  }
  return folded;
}
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Fold long lines in the calendar feed (issue-45)`

## Task 4: the route and its documentation (criteria 1, 2, 3, 7, 9)

Files: `test/app.test.ts`, `src/web/app.ts`, `README.md`, `docs/api.md`.

1. Add the failing tests to `test/app.test.ts`, before `describe('the rest', ...)`:

```ts
describe('calendar feed', () => {
  const read = async (path = '/leave.ics') => (await request(path)).text();

  it('serves every request of everyone as a calendar', async () => {
    const one = store.addRequest({ personId: 1, ...week });
    const two = store.addRequest({ personId: 2, ...week });
    const response = await request('/leave.ics');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    const body = await response.text();
    expect(body.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(body.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(body.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(body.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(2);
    for (const { id, personName, createdAt } of [one, two]) {
      expect(body).toContain(`UID:leave-${id}@leave-planner\r\nDTSTAMP:${createdAt.replace(/[-:]/g, '')}\r\n`);
      expect(body).toContain(`SUMMARY:${personName}\r\n`);
    }
    expect(await read()).toBe(body);
  });

  it('ignores a query string', async () => {
    store.addRequest({ personId: 1, ...week });
    store.addRequest({ personId: 2, ...week });
    const filtered = await read('/leave.ics?personId=2');
    expect(filtered.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(2);
    expect(filtered).toBe(await read());
  });

  it('serves a calendar without events when there are no requests', async () => {
    const response = await request('/leave.ics');
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain('BEGIN:VCALENDAR');
    expect(body).not.toContain('VEVENT');
  });
});
```

2. Run `npm test`. Expected: the three new tests fail (404).
3. Implement in `src/web/app.ts`: add the import `import { toCalendar } from '../leave/calendar.js';` above the `rules.js` import, and add this case before `case 'GET /health':`

```ts
    case 'GET /leave.ics':
      return send(res, 200, 'text/calendar', toCalendar(store.listRequests()));
```

4. `README.md`, in "Pages and API": add the table row below `POST /api/requests`:

```
| `GET /leave.ics` | every request as an iCalendar file |
```

and replace "The JSON routes, with their fields, examples and errors, are described in" with "The JSON routes and the calendar feed, with their fields, examples and errors, are described in".

5. `docs/api.md`: replace the line "Success bodies are JSON. The server sends them on one line; the examples here are indented for reading." with:

```
Success bodies are JSON, except that of [`GET /leave.ics`](#get-leaveics), which is an iCalendar file. The server sends JSON on one line; the JSON examples here are indented for reading.
```

and add this section before `## GET /health`:

````markdown
## GET /leave.ics

Every leave request, of all people and whatever its status, as an iCalendar (RFC 5545) file for calendar programs, ordered by `startDate`, then `id`. The success body is not JSON.

**Request fields:** none. A query string is ignored.

**Response** (200, `text/calendar; charset=utf-8`): one `VCALENDAR` with one all-day `VEVENT` per request. Lines end with CRLF, and a line longer than 75 octets is folded onto further lines that start with a space. With no requests the calendar holds no event.

| Property | Meaning |
|---|---|
| `UID` | `leave-<id>@leave-planner`, from the id of the request |
| `DTSTAMP` | time the request was created, in UTC |
| `DTSTART;VALUE=DATE` | first day of leave |
| `DTEND;VALUE=DATE` | the day after the last day of leave (not included, as iCalendar has it) |
| `DURATION` | instead of `DTEND` when the last day is `9999-12-31`: the number of calendar days |
| `SUMMARY` | name of the person, with `\`, `;`, `,` and line breaks escaped; other control characters except tab are left out |

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl http://127.0.0.1:3000/leave.ics
```

Status `200` (after the request in the `POST` example above was added to a new database):

```
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Leave planner//Leave planner//EN
BEGIN:VEVENT
UID:leave-1@leave-planner
DTSTAMP:20261224T090000Z
DTSTART;VALUE=DATE:20270104
DTEND;VALUE=DATE:20270109
SUMMARY:Asha Verma
END:VEVENT
END:VCALENDAR
```
````

6. Run `npm test`: passes. Run `npm run build`: passes.
7. Commit: `Offer the leave as a calendar feed at /leave.ics (issue-45)`

## Criteria to tasks

| Criterion | Task |
|---|---|
| 1 status, type, frame, CRLF | 1, 4 |
| 2 one event per request, UID, DTSTAMP | 1, 4 |
| 3 all-day, start date, name | 1, 2, 3, 4 |
| 4 exclusive DTEND | 1 |
| 5 escaping | 2 |
| 6 folding | 3 |
| 7 empty calendar | 1, 4 |
| 8 `9999-12-31` | 1 |
| 9 documentation | 4 |
