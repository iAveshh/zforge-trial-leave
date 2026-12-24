# Plan: Show public holidays in the calendar (issue-43)

Spec: `zforge-evidence/issue-43/spec.md`. Tier: medium.

Commands used: `npm test`, `npm run build` (`npm ci` only if dependencies are missing). Run `npm run build` at the end of every task; it must pass. No database, API or dependency change. The repository's imports end in `.js`; keep that. CI also type-checks `src/` and `test/`, which a zforge run cannot do, so keep the test code explicitly typed as written; the pull request should say the type check is left to CI.

## Task 1: Look up a holiday name by date

Criteria: 1, 5, 6 (the lookup they rest on).

Files: `src/leave/holidays.ts`, `test/holidays.test.ts`.

1. Failing test. In `test/holidays.test.ts` change the import to `import { HOLIDAYS, holidayName, holidaysFrom } from '../src/leave/holidays.js';` and add:

```ts
describe('holidayName', () => {
  it('names a listed holiday and no other day', () => {
    expect(holidayName('2027-01-01')).toBe("New Year's Day");
    expect(holidayName('2027-01-26')).toBe('Republic Day');
    expect(holidayName('2027-01-25')).toBeUndefined();
    expect(holidayName('2027-01-27')).toBeUndefined();
  });

  it('reads the list it is given, a weekend date included', () => {
    const list = [{ date: '2027-01-02', name: 'Test holiday' }];
    expect(holidayName('2027-01-02', list)).toBe('Test holiday');
    expect(holidayName('2027-01-01', list)).toBeUndefined();
  });
});
```

2. `npm test`: the two new tests fail (`holidayName` is not a function).
3. Implement, at the end of `src/leave/holidays.ts`:

```ts
/** The name of the holiday on an ISO date, if that date is one. */
export function holidayName(date: string, holidays: readonly Holiday[] = HOLIDAYS): string | undefined {
  return holidays.find((holiday) => holiday.date === date)?.name;
}
```

4. `npm test` passes. `npm run build` passes.
5. Commit: `feat: look up a public holiday by date`

## Task 2: Nobody is away on a holiday

Criteria: 2, 3.

Files: `src/leave/calendar.ts`, `test/calendar.test.ts`, `test/calendar-page.test.ts`.

1. Failing tests.
   - `test/calendar.test.ts`, in `describe('who is away')`, add:

```ts
  it('shows nobody on a holiday and keeps the days around it', () => {
    expect(away([leave(1, 'Asha', '2027-01-22', '2027-01-27')])).toEqual({
      22: ['Asha'],
      25: ['Asha'],
      27: ['Asha'],
    });
  });
```

   - Same file, in `shows the covered days of requests that cross the month`, 1 January is a listed holiday, so the expectation becomes `{ 4: ['Asha'], 28: ['Ben'], 29: ['Ben'] }` (changed on purpose).
   - `test/calendar-page.test.ts`, in `names who is away on weekdays and nobody at weekends`, remove the `['Fri 1', ['Ben Okafor']],` entry (1 January is a holiday; changed on purpose).
   - Same file, add (person 6 is the manager):

```ts
  it('shows nobody on a holiday, whatever the status of the request', async () => {
    for (const personId of [1, 2, 3]) store.addRequest({ personId, startDate: '2027-01-25', endDate: '2027-01-27' });
    const [, second, third] = store.listRequests();
    store.answerRequest(second!.id, 'approved', 6);
    store.answerRequest(third!.id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    const namesOn = (label: string) => days.find((day) => day.label === label)?.names;
    expect(namesOn('Mon 25')).toHaveLength(3);
    expect(namesOn('Tue 26')).toEqual([]);
    expect(namesOn('Wed 27')).toHaveLength(3);
  });
```

2. `npm test`: these four tests fail because people are still listed on 1 and 26 January.
3. Implement in `src/leave/calendar.ts`: add `import { holidayName } from './holidays.js';`, and replace the comment and first line of `namesAway`:

```ts
/** The people away on a day, once each, in alphabetical order. Nobody at a weekend or on a holiday. Every status counts. */
export function namesAway(day: Day, requests: Absence[]): string[] {
  if (isWeekend(day.weekday) || holidayName(day.date) !== undefined) return [];
```

4. `npm test` passes. `npm run build` passes.
5. Commit: `fix: show nobody as away on a public holiday`

## Task 3: Show the holiday name on its day

Criteria: 1, 5, 6.

Files: `src/leave/calendar.ts`, `src/web/app.ts`, `src/web/views.ts`, `test/calendar-page.test.ts`.

1. Failing tests in `test/calendar-page.test.ts`.
   - Add the import `import { calendarPage } from '../src/web/views.js';`.
   - In `lists every day of the asked month in order`, change `'<li class="day starts-5">'` to `'<li class="day holiday starts-5">'` (changed on purpose).
   - Add:

```ts
  /** The classes and the content of each day item. */
  const itemsIn = (html: string) =>
    [...html.matchAll(/<li class="(day[^"]*)">(<span class="day-label">.*)<\/li>$/gm)].map((match) => ({
      classes: match[1]!.split(' '),
      content: match[2]!,
    }));

  it.each<{ month: string; holidays: [number, string][] }>([
    { month: '2027-01', holidays: [[1, 'New Year&#39;s Day'], [26, 'Republic Day']] },
    { month: '2027-03', holidays: [[26, 'Good Friday']] },
    { month: '2027-12', holidays: [[24, 'Christmas holiday']] },
    { month: '2027-02', holidays: [] },
  ])('names and marks the holidays of $month, and no other day', async ({ month, holidays }) => {
    const items = itemsIn((await get(`/calendar?month=${month}`)).html);
    const marked = items.flatMap((item, index) => (item.classes.includes('holiday') ? [index + 1] : []));
    expect(marked).toEqual(holidays.map(([day]) => day));
    for (const [day, name] of holidays) {
      expect(items[day - 1]?.content).toContain(`<span class="holiday-name">${name}</span>`);
    }
    expect(items.filter((item) => item.content.includes('holiday-name'))).toHaveLength(holidays.length);
  });

  it('keeps both markings on a weekend holiday and escapes its name', () => {
    const saturday = { date: '2027-01-02', day: 2, weekday: 6, names: [], holiday: '<b>Test</b>' };
    const [item] = itemsIn(calendarPage({ year: 2027, month: 1 }, [saturday], [], 1));
    expect(item?.classes).toEqual(['day', 'weekend', 'holiday', 'starts-6']);
    expect(item?.content).toContain('<span class="holiday-name">&lt;b&gt;Test&lt;/b&gt;</span>');
    expect(item?.content).not.toContain('class="names"');
  });
```

2. `npm test`: the holiday months, the weekend holiday test and the changed class list fail (the `2027-02` case already passes).
3. Implement.
   - `src/leave/calendar.ts`:

```ts
/** A day of the calendar with the people away on it, and the name of its holiday if it is one. */
export type CalendarDay = Day & { names: string[]; holiday?: string | undefined };
```

   - `src/web/app.ts`: add `import { holidayName } from '../leave/holidays.js';` and in `case 'GET /calendar'`:

```ts
      const filled = days.map((day) => ({ ...day, names: namesAway(day, requests), holiday: holidayName(day.date) }));
```

   - `src/web/views.ts`, `dayItem`: after the weekend line add `if (day.holiday !== undefined) classes.push('holiday');`, and replace the `list` line and the `return` with:

```ts
  const list = names ? `<ul class="names">${names}</ul>` : '';
  const content = day.holiday === undefined ? list : `<span class="holiday-name">${escapeHtml(day.holiday)}</span>`;
  return `<li class="${classes.join(' ')}"><span class="day-label">${WEEKDAY_NAMES[day.weekday]} ${day.day}</span>${content}</li>`;
```

4. `npm test` passes. `npm run build` passes.
5. Commit: `feat: show the holiday name in the calendar`

## Task 4: Give a holiday day a double border

Criteria: 4, 5, 6.

Files: `src/web/html.ts`, `test/calendar-page.test.ts`.

1. Failing test in `test/calendar-page.test.ts`:

```ts
  it('gives only a holiday a double border, in both layouts', async () => {
    const { html } = await get('/calendar?month=2027-01');
    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const [narrow = '', wide = ''] = styles.split('@media (min-width: 40rem)');
    // Two classes beat the single class of .day, so its border in the wide layout does not win.
    expect(narrow).toContain('.day.holiday { border: 3px double #1f2933; }');
    expect(narrow).toContain('.holiday-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }');
    expect(wide).not.toContain('.holiday ');
    expect(wide).not.toContain('.holiday.');
    expect(styles.match(/double/g)).toHaveLength(1);
    expect(styles).toContain('.weekend { background: #eef1f4; color: #52606d; }');
  });
```

2. `npm test`: the new test fails.
3. Implement in `src/web/html.ts`, in `STYLES`, directly after the `.weekend` rule and before `@media (min-width: 40rem)`:

```css
  .day.holiday { border: 3px double #1f2933; }
  .holiday-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
```

4. `npm test` passes. `npm run build` passes.
5. Commit: `feat: mark holidays in the calendar with a double border`

## Rendered check

The commands above cannot render a page. If the verify stage or the reviewer has a browser, check January 2027 at 375px (stacked) and at 40rem or wider (7 columns): days 1 and 26 show a double border and a wrapped name, weekends and ordinary days do not. Otherwise the pull request says the look was not checked in a rendered browser.

## Criteria map

| Criterion | Tasks |
| --- | --- |
| 1 name on its day | 1, 3 |
| 2 no people, any status | 2 |
| 3 surrounding days keep the person | 2 |
| 4 double border in both layouts | 4 |
| 5 weekend holiday | 1, 3, 4 |
| 6 no marking on other days | 1, 3, 4 |
