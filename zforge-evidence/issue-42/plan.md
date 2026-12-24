# Plan: Mark today in the calendar (issue-42, #42)

Spec: `zforge-evidence/issue-42/spec.md`. Tier: medium. No database, API, configuration or dependency change.

Commands: `npm test` and `npm run build` (dependencies: `npm ci`). `npm test` runs every test file; read the results of `test/calendar-page.test.ts`.

| Acceptance criterion | Task |
|---|---|
| 1 word `Today`, with and without `month` | 1 |
| 2 border, narrow and from 40rem | 2 |
| 3 no other day has the word or the border | 1 (word, class), 2 (rule selects that class only) |
| 4 other months and years mark nothing | 1 |
| 5 UTC day | 1 |
| 6 weekend today keeps weekend styling | 1 (classes), 2 (rule sets the border only) |

## Task 1: Mark today's item with a class and the word

Files: `test/calendar-page.test.ts`, `src/web/app.ts`, `src/web/views.ts`.

### 1.1 Failing tests

In `test/calendar-page.test.ts`, replace the `daysIn` helper and its comment with:

```ts
/** The day items of a calendar page: label, names, the marks of a weekend and of today, and the word Today. */
const daysIn = (html: string) =>
  html
    .split('<li class="day')
    .slice(1)
    .map((item) => {
      const classes = item.slice(0, item.indexOf('"')).split(' ');
      return {
        weekend: classes.includes('weekend'),
        today: classes.includes('today'),
        word: item.includes('<span class="today-mark">Today</span>'),
        label: /<span class="day-label">([^<]*)<\/span>/.exec(item)?.[1],
        names: [...item.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]),
      };
    });

/** The labels of the days carrying the class and of the days carrying the word. */
const marked = (html: string) => ({
  today: daysIn(html).filter((day) => day.today).map((day) => day.label),
  word: daysIn(html).filter((day) => day.word).map((day) => day.label),
});

/** A page from a second server with its own clock. */
async function getWithClock(now: () => Date, path: string) {
  const other = createApp(store, () => {}, now);
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${(other.address() as AddressInfo).port}${path}`);
    return await response.text();
  } finally {
    other.closeAllConnections();
    await new Promise((resolve) => other.close(resolve));
  }
}
```

Add these tests at the end of the `describe('calendar page', ...)` block:

```ts
  it.each(['/calendar', '/calendar?month=2027-03'])('marks only today on %s', async (path) => {
    const { html } = await get(path);
    expect(marked(html)).toEqual({ today: ['Wed 31'], word: ['Wed 31'] });
    expect(html.match(/>Today</g)).toHaveLength(1);
    expect(html).toContain('<span class="day-label">Wed 31</span><span class="today-mark">Today</span>');
  });

  it.each(['2027-02', '2027-04', '2026-03', '2028-03'])('marks nothing in %s', async (month) => {
    const { html } = await get(`/calendar?month=${month}`);
    expect(marked(html)).toEqual({ today: [], word: [] });
    expect(html).not.toContain('>Today<');
  });

  it('takes today in UTC, whatever the time zone of the server', async () => {
    const zone = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati';
    try {
      // Fourteen hours ahead: the local date is already 1 April.
      expect(new Date('2027-03-31T23:30:00Z').getDate()).toBe(1);
      const { html } = await get('/calendar');
      expect(html).toContain('<h1>March 2027</h1>');
      expect(marked(html)).toEqual({ today: ['Wed 31'], word: ['Wed 31'] });
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('marks a weekend day that is today and keeps it a weekend', async () => {
    const html = await getWithClock(() => new Date('2027-04-03T12:00:00Z'), '/calendar');
    expect(marked(html)).toEqual({ today: ['Sat 3'], word: ['Sat 3'] });
    expect(daysIn(html)[2]).toMatchObject({ weekend: true, today: true });
  });

  it('reads the clock once, so the month and the mark agree at midnight', async () => {
    const times = ['2027-03-31T23:59:59.999Z', '2027-04-01T00:00:00.000Z'];
    const html = await getWithClock(() => new Date(times.shift() ?? '2027-04-01T00:00:00.000Z'), '/calendar');
    expect(html).toContain('<h1>March 2027</h1>');
    expect(marked(html)).toEqual({ today: ['Wed 31'], word: ['Wed 31'] });
  });
```

Run `npm test`. Expected: fails. Both "marks only today" cases, the UTC test, the weekend test and the midnight test fail because nothing is marked. The "marks nothing" cases and the existing tests pass.

### 1.2 Implementation

`src/web/app.ts`, replace `todayUtc`:

```ts
/** The ISO date of a moment, or of the present, in UTC. */
const todayUtc = (at: Date = new Date()) => at.toISOString().slice(0, 10);
```

The two calls in `GET /requests/new` and `POST /requests` stay as they are.

`src/web/app.ts`, in `case 'GET /calendar'`, replace the lines from `const month = ...` to the end of the case with:

```ts
      // One reading of the clock, so that the month shown and the day marked agree at midnight.
      const at = now();
      const month = wanted === null ? currentMonth(at) : parseMonth(wanted);
      const people = store.listPeople();
      const personId = currentPersonId(req, people);
      if (!month) return sendHtml(res, 400, calendarErrorPage(currentMonth(at), people, personId));
      const days = daysOfMonth(month);
      const requests = store.listRequestsBetween(days[0]!.date, days.at(-1)!.date);
      const filled = days.map((day) => ({ ...day, names: namesAway(day, requests) }));
      return sendHtml(res, 200, calendarPage(month, filled, people, personId, todayUtc(at)));
```

`src/web/views.ts`, replace `dayItem`:

```ts
function dayItem(day: CalendarDay, index: number, today: string): string {
  const classes = ['day'];
  if (isWeekend(day.weekday)) classes.push('weekend');
  // The column of the first day in a week that starts on Monday: 1 to 7.
  if (index === 0) classes.push(`starts-${((day.weekday + 6) % 7) + 1}`);
  const isToday = day.date === today;
  if (isToday) classes.push('today');
  const mark = isToday ? '<span class="today-mark">Today</span>' : '';
  const names = day.names.map((name) => `<li>${escapeHtml(name)}</li>`).join('');
  const list = names ? `<ul class="names">${names}</ul>` : '';
  return `<li class="${classes.join(' ')}"><span class="day-label">${WEEKDAY_NAMES[day.weekday]} ${day.day}</span>${mark}${list}</li>`;
}
```

In `calendarPage`, add the last parameter `today: string` (after `currentPersonId: number`) and replace `${days.map(dayItem).join('\n')}` with:

```ts
${days.map((day, index) => dayItem(day, index, today)).join('\n')}
```

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit: `feat: mark today with the word Today in the calendar (#42)`

## Task 2: Give today's item a border

Files: `test/calendar-page.test.ts`, `src/web/html.ts`.

### 2.1 Failing test

Add at the end of the `describe` block:

```ts
  it('gives today a border that the wide grid does not override', async () => {
    const { html } = await get('/calendar');
    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const [narrow = '', wide = ''] = styles.split('@media (min-width: 40rem)');
    // Two classes outrank the .day border inside the media query, so one rule serves both widths.
    expect(narrow).toContain('.day.today { border: 2px solid #0b5cad; }');
    expect(wide).not.toContain('today');
  });
```

Run `npm test`. Expected: fails in this test only, the rule is missing.

### 2.2 Implementation

In `src/web/html.ts`, in `STYLES`, add after the `.weekend` line and before `@media (min-width: 40rem)`:

```css
  .day.today { border: 2px solid #0b5cad; }
```

It sets no background or text colour, so a weekend that is today keeps the weekend styling. The word needs no rule of its own.

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit: `feat: put a border around today in the calendar (#42)`
