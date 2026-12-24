# Plan: Better dates (issue-38)

Spec: `zforge-evidence/issue-38/spec.md`. Tier: medium.

Goal: `GET /` shows dates as `4 Jan 2027` inside `<time class="date" datetime="2027-01-04">`, and a single day once. The API, the stored data and the form stay as they are.

Commands: only `npm test` and `npm run build`. Dependencies are installed with `npm ci` if `node_modules` is missing. No new dependency, route, setting or migration.

## Task 1: date formatter

Criteria: 5, 6 (formatter part), and the text format of 1.

Files:
- Create `test/dates.test.ts`
- Create `src/web/dates.ts`

Steps:

1. Write the failing test, `test/dates.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate } from '../src/web/dates.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('formatDate', () => {
  it.each([
    ['2027-01-04', '4 Jan 2027'],
    ['2027-02-28', '28 Feb 2027'],
    ['2027-03-01', '1 Mar 2027'],
    ['2027-04-10', '10 Apr 2027'],
    ['2027-05-05', '5 May 2027'],
    ['2027-06-30', '30 Jun 2027'],
    ['2027-07-01', '1 Jul 2027'],
    ['2027-08-09', '9 Aug 2027'],
    ['2027-09-15', '15 Sep 2027'],
    ['2027-10-20', '20 Oct 2027'],
    ['2027-11-11', '11 Nov 2027'],
    ['2027-12-31', '31 Dec 2027'],
    ['2028-02-29', '29 Feb 2028'],
    ['0099-01-01', '1 Jan 0099'],
  ])('writes %s as %s', (value, text) => {
    expect(formatDate(value)).toBe(text);
  });

  it.each([
    ['America/New_York', 300],
    ['Pacific/Auckland', -780],
  ])('gives the stored day in %s', (zone, offset) => {
    vi.stubEnv('TZ', zone);
    // Proves the zone is in effect, so the check below means something.
    expect(new Date('2027-01-04T00:00:00Z').getTimezoneOffset()).toBe(offset);
    expect(formatDate('2027-01-04')).toBe('4 Jan 2027');
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027');
    expect(formatDate('2027-12-31')).toBe('31 Dec 2027');
  });

  it.each(['', 'soon', '2027-02-30', '2027-13-01', '2027-1-4', '2027-01-04T00:00:00Z', '<b>soon</b>'])(
    'returns %j unchanged',
    (value) => {
      expect(formatDate(value)).toBe(value);
    },
  );
});
```

2. Run `npm test`. Expected: fails, `test/dates.test.ts` cannot load `../src/web/dates.js`; all other tests pass.
3. Implement, `src/web/dates.ts`:

```ts
import { isIsoDate } from '../leave/days.js';

// English, to match the pages' lang="en". Fixed here so the text does not depend on the Node build.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A YYYY-MM-DD date as "4 Jan 2027". Anything that is not a real ISO date is returned unchanged. */
export function formatDate(value: string): string {
  if (!isIsoDate(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${year}`;
}
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: add a readable date formatter (issue-38)`

## Task 2: the list page shows readable dates

Criteria: 1, 2, 3, 4, 6 (page part).

Files:
- Modify `test/app.test.ts` (the `pages` describe block)
- Modify `src/web/views.ts`

Steps:

1. Write the failing tests. In the existing test `lists requests with name, dates, days and status`, replace the list of expected texts with the following, so it asserts the visible text (an ISO string alone would still match the `datetime` attribute):

```ts
    for (const text of ['Ben Okafor', '>4 Jan 2027</time>', '>8 Jan 2027</time>', '<td>5</td>', 'pending']) {
      expect(html).toContain(text);
    }
```

Add directly after that test, inside `describe('pages', ...)`:

```ts
  /** The content of the dates cell (the second one) of every row of the list. */
  const dateCells = async () => {
    const html = await (await request('/')).text();
    return [...html.matchAll(/<tr>\n<td>.*<\/td>\n<td>(.*)<\/td>/g)].map((match) => match[1]!);
  };
  const time = (value: string, text: string) => `<time class="date" datetime="${value}">${text}</time>`;

  it('shows the first and last day as readable text, keeping the stored value', async () => {
    store.addRequest({ personId: 2, ...week });
    const cells = await dateCells();
    expect(cells).toEqual([`${time('2027-01-04', '4 Jan 2027')} to ${time('2027-01-08', '8 Jan 2027')}`]);
    const visible = cells[0]!.replace(/<[^>]*>/g, '');
    expect(visible).toBe('4 Jan 2027 to 8 Jan 2027');
    expect(visible).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('shows a single day once', async () => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04' });
    expect(await dateCells()).toEqual([time('2027-01-04', '4 Jan 2027')]);
  });

  it('shows a stored value that is not a date as escaped text, without a time element', async () => {
    db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, ?, ?)').run(
      '<b>soon</b>',
      '2027-02-30',
    );
    expect(await dateCells()).toEqual(['&lt;b&gt;soon&lt;/b&gt; to 2027-02-30']);
  });
```

2. Run `npm test`. Expected: the updated list test and the three new tests fail (the page still prints ISO dates in `span` elements); the rest pass.
3. Implement in `src/web/views.ts`. Add the imports (keeping the existing two):

```ts
import { isIsoDate } from '../leave/days.js';
import { formatDate } from './dates.js';
```

Add above `requestListPage`:

```ts
/** A stored date for the reader, with the exact value kept. Anything else is shown as it is, escaped. */
function dateHtml(value: string): string {
  if (!isIsoDate(value)) return escapeHtml(value);
  return `<time class="date" datetime="${escapeHtml(value)}">${escapeHtml(formatDate(value))}</time>`;
}

/** The first and last day, or the one day when they are the same. */
function datesHtml({ startDate, endDate }: LeaveRequest): string {
  return startDate === endDate ? dateHtml(startDate) : `${dateHtml(startDate)} to ${dateHtml(endDate)}`;
}
```

In the row template, replace the whole dates cell line (the one with the two `span class="date"` elements) with:

```ts
<td>${datesHtml(request)}</td>
```

The `.date` rule in `src/web/html.ts` stays unchanged and now applies to the `time` elements.

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: show readable dates on the list of requests (issue-38)`

## Task 3: guard the API and the form

Criteria: 7, 8. These tests protect behaviour that must not change, so they pass as soon as they are written. A failure means an earlier task changed something it must not.

Files:
- Modify `test/app.test.ts`

Steps:

1. Add inside `describe('API', ...)`:

```ts
  it.each([
    ['several days', week],
    ['a single day', { startDate: '2027-01-04', endDate: '2027-01-04' }],
  ])('keeps ISO dates for %s', async (_name, dates) => {
    const added = await postJson(JSON.stringify({ personId: 4, ...dates }));
    expect(await added.json()).toMatchObject(dates);
    expect(await (await request('/api/requests')).json()).toMatchObject([dates]);
  });
```

2. In the existing test `shows a form error and keeps the typed dates`, replace the two `value="..."` assertions with these, which also fix the field type:

```ts
    expect(html).toContain('<input type="date" id="startDate" name="startDate" value="2027-01-08" required>');
    expect(html).toContain('<input type="date" id="endDate" name="endDate" value="2027-01-04" required>');
```

3. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
4. Commit: `test: keep the API and form dates in ISO form (issue-38)`

## Criteria coverage

| Criterion | Task |
|---|---|
| 1 | 1, 2 |
| 2 | 2 |
| 3 | 2 |
| 4 | 2 |
| 5 | 1 |
| 6 | 1, 2 |
| 7 | 3 |
| 8 | 3 |

## Review note

The spec's layout risk (a wider dates column on a narrow page) is checked at review, in a browser where the tools allow it, otherwise from the CSS.
