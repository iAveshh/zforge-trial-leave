import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { createApp } from '../src/web/app.js';
import { calendarPage } from '../src/web/views.js';
import { migrations } from './helpers.js';

let db: DatabaseSync;
let store: LeaveStore;
let server: ReturnType<typeof createApp>;
let base: string;

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
  server = createApp(store, () => {}, () => new Date('2027-03-31T23:30:00Z'));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function get(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, type: response.headers.get('content-type'), html: await response.text() };
}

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

describe('calendar page', () => {
  const stylesOf = async (path: string) => /<style>([\s\S]*)<\/style>/.exec((await get(path)).html)![1]!;

  it('uses the grid on paper at any width', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    expect(styles).toContain('@media (min-width: 40rem), print {');
  });

  const printBlock = /@media print \{[\s\S]*?\n  \}/;

  it('hides the month links and the calendar page header on paper only', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    const print = printBlock.exec(styles)?.[0] ?? '';
    expect(print).toContain('.months { display: none; }');
    expect(print).toContain('body:has(.calendar) header { display: none; }');
    expect(styles.indexOf('@media print {')).toBeGreaterThan(styles.indexOf('@media (min-width: 40rem), print {'));
    const screen = styles.replace(printBlock, '');
    expect(screen).not.toMatch(/(\.months|\.calendar|header)[^{}]*\{[^}]*display: none/);
    expect(screen).not.toContain(':has(');
  });

  it('makes the printed month compact and as wide as the paper', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    const print = printBlock.exec(styles)?.[0] ?? '';
    expect(print).toContain('main:has(.calendar), main:has(.calendar) + footer { max-width: none; padding: 0; }');
    expect(print).toContain('main:has(.calendar) h1 { margin: 0 0 0.25rem; font-size: 1.2rem; }');
    expect(print).toContain(
      '.day { gap: 0; min-height: 3.5rem; padding: 0.2rem; font-size: 0.75rem; line-height: 1.2; break-inside: avoid; }',
    );
  });

  it('leaves the header of other pages on paper', async () => {
    for (const path of ['/', '/requests/new', '/calendar?month=bad']) {
      expect((await get(path)).html).not.toContain('class="calendar"');
    }
  });

  it('shows the current month in UTC', async () => {
    const { status, type, html } = await get('/calendar');
    expect(status).toBe(200);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('<h1>March 2027</h1>');
  });

  it('lists every day of the asked month in order', async () => {
    const { status, html } = await get('/calendar?month=2027-01');
    expect(status).toBe(200);
    expect(html).toContain('<h1>January 2027</h1>');
    const days = daysIn(html);
    expect(days.map((day) => Number(day.label?.split(' ')[1]))).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(days[0]?.label).toBe('Fri 1');
    expect(days[30]?.label).toBe('Sun 31');
    expect(html).toContain('<li class="day holiday starts-5">');
  });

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
    const [item] = itemsIn(calendarPage({ year: 2027, month: 1 }, [saturday], [], 1, '2020-01-01'));
    expect(item?.classes).toEqual(['day', 'weekend', 'holiday', 'starts-6']);
    expect(item?.content).toContain('<span class="holiday-name">&lt;b&gt;Test&lt;/b&gt;</span>');
    expect(item?.content).not.toContain('class="names"');
  });

  it('names who is away on weekdays and nobody at weekends', async () => {
    store.addRequest({ personId: 2, startDate: '2026-12-31', endDate: '2027-01-04' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' });
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.filter((day) => day.names.length > 0).map((day) => [day.label, day.names])).toEqual([
      ['Mon 4', ['Asha Verma', 'Ben Okafor']],
    ]);
    expect(days.filter((day) => day.weekend).map((day) => day.label?.slice(0, 3))).toEqual(
      ['Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun'],
    );
  });

  it('shows nobody on a holiday, whatever the status of the request', async () => {
    for (const personId of [1, 2, 3]) store.addRequest({ personId, startDate: '2027-01-25', endDate: '2027-01-27' });
    const [, second, third] = store.listRequests();
    store.answerRequest(second!.id, 'approved', 6);
    store.answerRequest(third!.id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    const namesOn = (label: string) => days.find((day) => day.label === label)?.names;
    expect(namesOn('Mon 25')).toHaveLength(2);
    expect(namesOn('Tue 26')).toEqual([]);
    expect(namesOn('Wed 27')).toHaveLength(2);
  });

  it('leaves out cancelled and declined requests', async () => {
    const day = { startDate: '2027-01-04', endDate: '2027-01-04' };
    store.cancelRequest(store.addRequest({ personId: 1, ...day }).id, 1);
    store.answerRequest(store.addRequest({ personId: 2, ...day }).id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.filter((d) => d.names.length > 0)).toEqual([]);
  });

  it('links to the previous and next month across a year end', async () => {
    expect((await get('/calendar?month=2026-12')).html).toContain('<a href="/calendar?month=2027-01">Next month</a>');
    expect((await get('/calendar?month=2027-01')).html).toContain(
      '<a href="/calendar?month=2026-12">Previous month</a>',
    );
  });

  it('has no link past the ends of the range', async () => {
    const first = (await get('/calendar?month=0000-01')).html;
    expect(first).toContain('<h1>January 0000</h1>');
    expect(first).not.toContain('Previous month');
    expect(first).toContain('Next month');
    const last = (await get('/calendar?month=9999-12')).html;
    expect(last).toContain('<h1>December 9999</h1>');
    expect(last).not.toContain('Next month');
    expect(last).toContain('Previous month');
  });

  it('shows a name holding HTML as text', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<img src=x>');
    store.addRequest({ personId: 7, startDate: '2027-01-04', endDate: '2027-01-04' });
    const { html } = await get('/calendar?month=2027-01');
    expect(html).not.toContain('<img');
    expect(daysIn(html)[3]?.names).toEqual(['&lt;img src=x&gt;']);
  });

  it('leaves a declined request off the calendar and keeps it on the list', async () => {
    const { id } = store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.answerRequest(id, 'declined', 6);
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.flatMap((day) => day.names)).toEqual([]);
    expect((await get('/')).html).toContain('status-declined">declined</span>');
  });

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

  it.each(['2027-13', '2027-00', '2027-1', 'january', '2027-01-01', ''])('refuses month %j', async (value) => {
    const { status, type, html } = await get(`/calendar?month=${value}`);
    expect(status).toBe(400);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('Month must be a real month as YYYY-MM, for example 2027-01');
    expect(html).toContain('<a href="/calendar?month=2027-03">');
  });

  it('does not repeat the refused value', async () => {
    const { html } = await get('/calendar?month=zzqq');
    expect(html).not.toContain('zzqq');
  });

  it('stacks the days on a phone and uses a Monday-first grid from 40rem', async () => {
    const { html } = await get('/calendar?month=2027-01');
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const [narrow = '', wide = ''] = styles.split('@media (min-width: 40rem)');
    expect(narrow).toContain('.weekend { background: #eef1f4; color: #52606d; }');
    expect(narrow).toContain('.names li { overflow-wrap: anywhere; }');
    expect(narrow).not.toContain('grid');
    expect(wide).toContain('grid-template-columns: repeat(7, minmax(0, 1fr))');
    for (let column = 1; column <= 7; column += 1) {
      expect(wide).toContain(`.starts-${column} { grid-column-start: ${column}; }`);
    }
  });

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

  it('is linked from the header of every page, in a header that can wrap', async () => {
    for (const path of ['/', '/requests/new', '/calendar', '/calendar?month=bad']) {
      const { html } = await get(path);
      expect(html).toContain('<a href="/calendar">Calendar</a>');
      expect(html).toContain('nav { display: flex; flex-wrap: wrap; gap: 1rem; }');
    }
    const failed = await fetch(`${base}/requests`, {
      method: 'POST',
      body: new URLSearchParams({ startDate: 'x', endDate: 'x' }),
    });
    expect(failed.status).toBe(400);
    expect(await failed.text()).toContain('<a href="/calendar">Calendar</a>');
  });

  it('lets the first month decide', async () => {
    const good = await get('/calendar?month=2027-01&month=bad');
    expect(good.status).toBe(200);
    expect(good.html).toContain('<h1>January 2027</h1>');
    expect((await get('/calendar?month=bad&month=2027-01')).status).toBe(400);
  });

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

  it('gives today a border that the wide grid does not override', async () => {
    const { html } = await get('/calendar');
    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const [narrow = '', wide = ''] = styles.split('@media (min-width: 40rem)');
    // Two classes outrank the .day border inside the media query, so one rule serves both widths.
    expect(narrow).toContain('.day.today { border: 2px solid #0b5cad; }');
    expect(wide).not.toContain('today');
  });
});
