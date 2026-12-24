import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { createApp } from '../src/web/app.js';
import { migrations } from './helpers.js';

let db: DatabaseSync;
let store: LeaveStore;
let server: ReturnType<typeof createApp>;
let base: string;

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db);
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

/** The day items of a calendar page: label, names and whether it is marked as a weekend. */
const daysIn = (html: string) =>
  html
    .split('<li class="day')
    .slice(1)
    .map((item) => ({
      weekend: item.slice(0, item.indexOf('"')).includes('weekend'),
      label: /<span class="day-label">([^<]*)<\/span>/.exec(item)?.[1],
      names: [...item.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]),
    }));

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
    expect(screen).not.toContain('display: none');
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
    expect(html).toContain('<li class="day starts-5">');
  });

  it('names who is away on weekdays and nobody at weekends', async () => {
    store.addRequest({ personId: 2, startDate: '2026-12-31', endDate: '2027-01-04' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' });
    const days = daysIn((await get('/calendar?month=2027-01')).html);
    expect(days.filter((day) => day.names.length > 0).map((day) => [day.label, day.names])).toEqual([
      ['Fri 1', ['Ben Okafor']],
      ['Mon 4', ['Asha Verma', 'Ben Okafor']],
    ]);
    expect(days.filter((day) => day.weekend).map((day) => day.label?.slice(0, 3))).toEqual(
      ['Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun', 'Sat', 'Sun'],
    );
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
});
