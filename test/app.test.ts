import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { createHash } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { createApp } from '../src/web/app.js';
import { escapeHtml } from '../src/web/html.js';
import { requestListPage } from '../src/web/views.js';
import { migrations, newestMigration } from './helpers.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

let db: DatabaseSync;
let store: LeaveStore;
let server: ReturnType<typeof createApp>;
let base: string;
let lines: string[];

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
  lines = [];
  server = createApp(store, (line) => lines.push(line));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

const request = (path: string, init?: RequestInit) => fetch(base + path, { redirect: 'manual', ...init });

const postForm = (path: string, fields: Record<string, string>, cookie = '') =>
  request(path, { method: 'POST', body: new URLSearchParams(fields), headers: { cookie } });

const postJson = (body: string) =>
  request('/api/requests', { method: 'POST', body, headers: { 'content-type': 'application/json' } });

const week = { startDate: '2027-01-04', endDate: '2027-01-08' };
const tooLate = { startDate: '2029-01-04', endDate: '2029-01-05' };
const tooLateMessage = 'Start date must be no later than 2029-01-03 (730 days after today)';
const tooLong = { startDate: '2027-01-01', endDate: '2027-04-01' };
const tooLongMessage = 'A request can cover at most 90 calendar days';
const tooEarly = { startDate: '2026-12-27', endDate: '2027-01-08' };
const tooEarlyMessage = 'Start date must be no earlier than 2026-12-28 (7 days before today)';

// The header also links to the form, so look only inside <main>.
const mainOf = (html: string) => /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
const taken = 'This person already has a request from 2027-01-04 to 2027-01-08 that shares a day with this one';

const filterOptions = (html: string) => /<select id="filter-person" name="personId">(.*?)<\/select>/s.exec(html)?.[1];

/** The date of the Monday that is `weeks` weeks after 2027-01-04. */
const monday = (weeks: number) => new Date(Date.UTC(2027, 0, 4 + 7 * weeks)).toISOString().slice(0, 10);

/** Adds one request on each of the first `count` Mondays, latest first, so that id order is not date order. */
function addRequests(count: number) {
  for (let i = count - 1; i >= 0; i--) store.addRequest({ personId: 1, startDate: monday(i), endDate: monday(i) });
}

const mondays = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => monday(from + i));

const rows = (html: string) =>
  [...html.matchAll(/<tr>\n<td><a [^>]*>(.*?)<\/a><\/td>\n<td>.*?<\/td>\n<td>.*?<\/td>\n<td><time class="date" datetime="(.*?)"/g)].map((match) => ({
    name: match[1],
    start: match[2],
  }));

const pageLinks = (html: string) =>
  [...html.matchAll(/<a href="\/\?page=(\d+)">(.*?)<\/a>/g)].map((match) => `${match[2]} ${match[1]}`);

const listPage = async (path: string) => {
  const response = await request(path);
  expect(response.status).toBe(200);
  return response.text();
};

describe('pages', () => {
  it('lists requests with name, dates, days and status', async () => {
    store.addRequest({ personId: 2, ...week });
    const response = await request('/');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    for (const text of ['Ben Okafor', '>4 Jan 2027</time>', '>8 Jan 2027</time>', '<td>5</td>', 'pending']) {
      expect(html).toContain(text);
    }
  });

  it('says there are no requests and links to the new request form', async () => {
    const response = await request('/');
    expect(response.status).toBe(200);
    const main = mainOf(await response.text());
    expect(main).toContain('<p>No leave requests yet. <a href="/requests/new">Add a new request</a>.</p>');
    expect(main).not.toContain('<table');
  });

  it('shows the table and no empty-state text when there is a request', async () => {
    store.addRequest({ personId: 2, ...week });
    const main = mainOf(await (await request('/')).text());
    expect(main).toContain('<table class="requests">');
    expect(main).not.toContain('No leave requests yet.');
    expect(main).not.toContain('href="/requests/new"');
  });

  it('shows in the last column the UTC date each request was made, without the time', async () => {
    db.prepare(
      'INSERT INTO leave_requests (person_id, start_date, end_date, created_at) VALUES (?, ?, ?, ?)',
    ).run(2, week.startDate, week.endDate, '2026-11-30T23:59:58Z');
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Asked on</th></tr>');
    expect(html).toContain('<td><span class="status status-pending">pending</span></td>\n<td><span class="date">2026-11-30</span></td>\n</tr>');
    expect(html).not.toContain('23:59');
  });

  it('makes the table fit a narrow screen without cutting text', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    const narrow = /@media \(max-width: 30rem\) \{([\s\S]*?)\n  \}/.exec(html)?.[1] ?? '';
    expect(narrow).toContain('table { font-size: 0.75rem; }');
    expect(narrow).toContain('th, td { padding: 0.4rem 0.25rem; }');
    expect(narrow).toContain("th:first-child::after { content: ''; display: block; width: 4.5em; }");
    expect(html).toContain('.date { white-space: nowrap; }');
    expect(html).not.toMatch(/overflow(-x|-y)?: *(hidden|clip|auto|scroll)|text-overflow/);
  });

  it('links to the export, with and without requests', async () => {
    const link = '<a href="/export.csv">Download CSV</a>';
    expect(await (await request('/')).text()).toContain(link);
    store.addRequest({ personId: 1, ...week });
    expect(await (await request('/')).text()).toContain(link);
  });

  it('shows the team of each request next to the name', async () => {
    store.addRequest({ personId: 2, ...week });
    store.addRequest({ personId: 4, ...week });
    const html = await (await request('/')).text();
    expect(html).toMatch(/>Name<\/a><\/th><th>Team<\/th><th>Type<\/th><th[^>]*><a [^>]*>Dates</);
    expect(html).toContain('>Ben Okafor</a></td>\n<td>Maple</td>');
    expect(html).toContain('>Dmitri Sokolov</a></td>\n<td>Cedar</td>');
  });

  it('shows a team holding HTML as text', async () => {
    db.prepare('UPDATE people SET team = ? WHERE id = 2').run('<script>alert(1)</script>');
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<td>&lt;script&gt;alert(1)&lt;/script&gt;</td>');
  });

  it('makes the table smaller on a narrow screen so five columns fit 375 px', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('@media (max-width: 30rem)');
  });

  it('shows each request as a labelled block on a phone', async () => {
    store.addRequest({ personId: 2, ...week, note: 'Moving house' });
    store.addRequest({ personId: 3, startDate: '2027-01-04', endDate: '2027-01-04', dayPart: 'morning' });
    store.addRequest({ personId: 4, ...week });
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html.match(/name="decision" value="approved"/g)).toHaveLength(3);

    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const narrow = /@media \(max-width: 30rem\) \{[\s\S]*?\n  \}/.exec(styles)![0];
    expect(styles.replace(narrow, '')).not.toContain('.requests');
    for (const rule of [
      '.requests { display: block; font-size: 1rem; }',
      '.requests thead, .requests tbody, .requests tr, .requests td { display: block; }',
      '.requests tr { padding: 0.4rem 0.25rem; border-bottom: 1px solid #d9e0e6; }',
      '.requests th, .requests td { padding: 0.1rem 0; border-bottom: 0; }',
      '.requests td { overflow-wrap: anywhere; }',
      '.requests td::before { font-weight: 600; }',
      '.requests thead tr { display: flex; flex-wrap: wrap; column-gap: 1rem; }',
      ".requests thead tr::before { content: 'Sort by'; }",
      '.requests th:nth-child(2), .requests th:nth-child(3), .requests th:nth-child(6), .requests th:nth-child(7) { display: none; }',
      '.requests th:first-child::after { content: none; }',
    ]) {
      expect(narrow).toContain(rule);
    }

    // Each value is labelled with the heading of its column; only the headings that sort stay.
    const head = /<thead><tr>(.*)<\/tr><\/thead>/.exec(html)![1]!;
    const headings = [...head.matchAll(/<th[^>]*>(<a [^>]*>)?([^<]+)/g)];
    const labels = [...narrow.matchAll(/\.requests td:nth-child\((\d)\)::before \{ content: '([^']*): '; \}/g)];
    expect(labels.map((label) => [Number(label[1]), label[2]])).toEqual(headings.map((heading, i) => [i + 1, heading[2]]));
    expect(headings.flatMap((heading, i) => (heading[1] ? [] : [i + 1]))).toEqual([2, 3, 6, 7]);
  });

  /** The content of the dates cell (the second one) of every row of the list. */
  const dateCells = async () => {
    const html = await (await request('/')).text();
    return [...html.matchAll(/<tr>\n<td>.*<\/td>\n<td>.*<\/td>\n<td>.*<\/td>\n<td>(.*)<\/td>/g)].map((match) => match[1]!);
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

  it('shows a form with a label on every field', async () => {
    const response = await request('/requests/new');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('name="viewport"');
    for (const id of ['person', 'startDate', 'endDate', 'type', 'dayPart', 'note']) {
      expect(html).toContain(`<label for="${id}">`);
      expect(html).toContain(`id="${id}"`);
    }
  });

  it('shows the type of each request in its own column', async () => {
    store.addRequest({ personId: 2, ...week, type: 'sick' });
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Team</th><th>Type</th>');
    expect(html).toContain('Ben Okafor</a></td>\n<td>Maple</td>\n<td>sick</td>');
  });

  it('offers the three types with holiday chosen', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<select id="type" name="type">');
    expect(html).toContain(
      '<option value="holiday" selected>holiday</option><option value="sick">sick</option><option value="other">other</option>',
    );
  });

  it.each([
    [{ type: 'sick' }, 'sick'],
    [{}, 'holiday'],
  ])('stores the form sent with %j as %s', async (fields, type) => {
    expect((await postForm('/requests', { ...week, ...fields })).status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ type }]);
  });

  it.each(['', 'Sick', 'vacation'])('refuses the form type %j and keeps the dates', async (type) => {
    const response = await postForm('/requests', { ...week, type });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Type must be holiday, sick or other');
    expect(html).toContain('value="2027-01-04"');
    expect(html).toContain('value="2027-01-08"');
    expect(html).toContain('<option value="holiday" selected>');
    expect(store.listRequests()).toEqual([]);
  });

  it('keeps the chosen type after another error', async () => {
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04', type: 'other' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('<option value="other" selected>');
  });

  it('titles the new request page', async () => {
    const response = await request('/requests/new');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>New request - Leave planner</title>');
  });

  it('keeps the title when the form is shown again with an error', async () => {
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('<title>New request - Leave planner</title>');
  });

  it('titles the list page', async () => {
    const response = await request('/');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>Leave requests - Leave planner</title>');
  });

  it('saves the form for the person acted as, then goes to the list', async () => {
    const response = await postForm('/requests', week, 'other=1; act_as=3');
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(store.listRequests()).toMatchObject([{ personId: 3, ...week }]);
  });

  it.each(['', 'act_as=99', 'act_as=abc'])('acts as the first person with the cookie %j', async (cookie) => {
    await postForm('/requests', week, cookie);
    expect(store.listRequests()).toMatchObject([{ personId: 1 }]);
  });

  it('shows a form error and keeps the typed dates', async () => {
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('End date must not be before the start date');
    expect(html).toContain('<input type="date" id="startDate" name="startDate" value="2027-01-08" required>');
    expect(html).toContain('<input type="date" id="endDate" name="endDate" value="2027-01-04" required>');
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a start too far ahead in the form and keeps the typed dates', async () => {
    const response = await postForm('/requests', tooLate);
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(tooLateMessage);
    expect(html).toContain('value="2029-01-04"');
    expect(html).toContain('value="2029-01-05"');
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses 91 days in the form and stores nothing', async () => {
    const response = await postForm('/requests', tooLong);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain(tooLongMessage);
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a start too far back in the form and keeps the typed values', async () => {
    const response = await postForm('/requests', { ...tooEarly, note: 'Flu' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(tooEarlyMessage);
    for (const value of [tooEarly.startDate, tooEarly.endDate, 'Flu']) expect(html).toContain(`value="${value}"`);
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses an overlapping request on the form and keeps the typed dates', async () => {
    store.addRequest({ personId: 1, ...week });
    const response = await postForm('/requests', { startDate: '2027-01-07', endDate: '2027-01-12' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(taken);
    expect(html).toContain('value="2027-01-07"');
    expect(html).toContain('value="2027-01-12"');
    expect(store.listRequests()).toHaveLength(1);
  });

  it('escapes what was typed when it shows it again', async () => {
    const html = await (await postForm('/requests', { startDate: '"><script>', endDate: '"><img>' })).text();
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img>');
    expect(html).toContain('value="&quot;&gt;&lt;script&gt;"');
    expect(html).toContain('value="&quot;&gt;&lt;img&gt;"');
  });

  it('shows a name holding <script> as text', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    store.addRequest({ personId: 7, ...week });
    for (const path of ['/', '/requests/new']) {
      const html = await (await request(path, { headers: { cookie: 'act_as=7' } })).text();
      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    }
  });

  it('has an optional single-line note field without maxlength', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<label for="note">Note (optional, at most 200 characters)</label>');
    expect(html).toContain('<input type="text" id="note" name="note" value="" aria-describedby="note-hint">');
    expect(html).not.toContain('maxlength');
  });

  it('says at the note field that others can see the note', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<p id="note-hint">Everyone who can use this app can see the note.</p>');
  });

  it.each([
    ['', null],
    ['  Moving house  ', 'Moving house'],
    ['😀'.repeat(200), '😀'.repeat(200)],
  ])('saves the note %j from the form', async (note, stored) => {
    const response = await postForm('/requests', { ...week, note });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ note: stored }]);
  });

  it.each([
    ['a'.repeat(201), 'Note can be at most 200 characters'],
    ['a\u0000b', 'Note must be a single line without control characters'],
  ])('refuses the note %j and keeps what was typed', async (note, error) => {
    const response = await postForm('/requests', { ...week, note });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(error);
    for (const value of [week.startDate, week.endDate, note]) expect(html).toContain(`value="${value}"`);
    expect(store.listRequests()).toEqual([]);
  });

  it('keeps the note, escaped, when the dates are refused', async () => {
    const note = '"><script>alert(1)</script>';
    const response = await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04', note });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('value="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"');
  });

  const datesCell = '<td><time class="date" datetime="2027-01-04">4 Jan 2027</time> to <time class="date" datetime="2027-01-08">8 Jan 2027</time>';

  it('shows a note under the dates, and nothing extra without one', async () => {
    store.addRequest({ personId: 1, ...week, note: 'Moving house' });
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain(`${datesCell}<div class="note">Moving house</div></td>`);
    expect(html).toContain(`${datesCell}</td>`);
    expect(html.match(/class="note"/g)).toHaveLength(1);
    expect(html).toMatch(/\.note \{[^}]*overflow-wrap: anywhere/);
  });

  it('keeps a long note from widening its column', async () => {
    const html = await (await request('/')).text();
    // A zero width keeps the note out of the column sizes; the minimum then fills the cell.
    expect(html).toMatch(/\.note \{[^}]*\bwidth: 0; min-width: 100%;/);
  });

  it('shows a note holding HTML as text', async () => {
    store.addRequest({ personId: 1, ...week, note: '<script>alert(1)</script>' });
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<div class="note">&lt;script&gt;alert(1)&lt;/script&gt;</div>');
  });

  const monday = { startDate: '2027-01-04', endDate: '2027-01-04' };

  it('offers the whole day first and by default', async () => {
    const html = await (await request('/requests/new')).text();
    expect(html).toContain('<label for="dayPart">Part of the day</label>');
    expect(html).toContain(
      '<option value="" selected>Whole day</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option>',
    );
  });

  it.each(['morning', 'afternoon'])('saves half a day in the %s from the form', async (dayPart) => {
    const response = await postForm('/requests', { ...monday, dayPart });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ dayPart, days: 0.5 }]);
  });

  it('saves whole days when "Whole day" is chosen', async () => {
    const response = await postForm('/requests', { ...week, dayPart: '' });
    expect(response.status).toBe(303);
    expect(store.listRequests()).toMatchObject([{ dayPart: null, days: 5 }]);
  });

  it('refuses half a day over two days and keeps the choice', async () => {
    const response = await postForm('/requests', { ...monday, endDate: '2027-01-05', dayPart: 'afternoon' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Half a day needs the same first and last day');
    expect(html).toContain('<option value="afternoon" selected>');
    expect(html).toContain('value="2027-01-04"');
    expect(html).toContain('value="2027-01-05"');
    expect(store.listRequests()).toEqual([]);
  });

  it('accepts the other half of a day from the form and refuses the same half', async () => {
    expect((await postForm('/requests', { ...monday, dayPart: 'morning' })).status).toBe(303);
    expect((await postForm('/requests', { ...monday, dayPart: 'afternoon' })).status).toBe(303);
    const response = await postForm('/requests', { ...monday, dayPart: 'afternoon' });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain(
      'This person already has a request from 2027-01-04 to 2027-01-04 that shares a day with this one',
    );
    expect(store.listRequests()).toHaveLength(2);
  });

  it('refuses an unknown part of the day from the form', async () => {
    const response = await postForm('/requests', { ...monday, dayPart: '"><script>' });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain('Part of the day must be morning or afternoon');
    expect(html).not.toContain('<script>');
    expect(store.listRequests()).toEqual([]);
  });

  it.each(['morning', 'afternoon'])('lists half a day in the %s with its date once and 0.5 days', async (dayPart) => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04', dayPart });
    const html = await (await request('/')).text();
    expect(html).toContain(`<td><time class="date" datetime="2027-01-04">4 Jan 2027</time>, ${dayPart}</td>`);
    expect(html).toContain('<td>0.5</td>');
  });

  it('lists whole days from the first to the last date', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain('<td><time class="date" datetime="2027-01-04">4 Jan 2027</time> to <time class="date" datetime="2027-01-08">8 Jan 2027</time></td>');
  });

  it('remembers who to act as in a cookie', async () => {
    const response = await postForm('/act-as', { personId: '6' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toBe('act_as=6; Path=/; HttpOnly; SameSite=Lax');
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html).toContain('<option value="6" selected>');
  });

  it.each([
    ['the request list', () => request('/'), 200],
    ['the new request form', () => request('/requests/new'), 200],
    ['the form with an error', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
  ] as const)('ends %s with the version footer', async (_name, load, status) => {
    const response = await load();
    expect(response.status).toBe(status);
    expect(await response.text()).toContain(`</main>\n<footer>Version ${version}</footer>\n</body>`);
  });

  it.each(['99', 'abc', '', '1.5'])('refuses to act as %j', async (personId) => {
    const response = await postForm('/act-as', { personId });
    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  // Request 1: Ben, later, 2 days. Request 2: Asha, earlier, 10 days.
  const addTwoToSort = () => {
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-15' });
  };
  const namesListed = (html: string) => [...html.matchAll(/<tr>\n<td><a [^>]*>([^<]*)<\/a><\/td>/g)].map((match) => match[1]);

  it.each([
    ['/', ['Asha Verma', 'Ben Okafor']],
    ['/?other=1', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=start', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=name', ['Asha Verma', 'Ben Okafor']],
    ['/?sort=days', ['Ben Okafor', 'Asha Verma']],
  ])('lists the requests in order on %s', async (path, names) => {
    addTwoToSort();
    const response = await request(path);
    expect(response.status).toBe(200);
    expect(namesListed(await response.text())).toEqual(names);
  });

  it('orders by name rather than by start date', async () => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-01' });
    expect(namesListed(await (await request('/?sort=name')).text())).toEqual(['Asha Verma', 'Ben Okafor']);
    expect(namesListed(await (await request('/?sort=start')).text())).toEqual(['Ben Okafor', 'Asha Verma']);
  });

  it.each(['sort=status', 'sort=', 'sort', 'sort=Name', 'sort=name&sort=name', 'sort=days&sort=name'])(
    'refuses %s, with or without requests',
    async (query) => {
      for (const add of [false, true]) {
        if (add) addTwoToSort();
        const response = await request(`/?${query}`);
        expect(response.status).toBe(400);
        expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
        expect(await response.text()).toBe('Unknown sort order');
      }
    },
  );

  it.each([
    ['/', 'start'],
    ['/?sort=name', 'name'],
    ['/?sort=start', 'start'],
    ['/?sort=days', 'days'],
  ])('links the column titles and marks the order in use on %s', async (path, used) => {
    addTwoToSort();
    const html = await (await request(path)).text();
    const cell = (key: string, title: string) =>
      `<th${key === used ? ' aria-sort="ascending"' : ''}><a href="/?sort=${key}">${title}</a></th>`;
    expect(html).toContain(
      `<tr>${cell('name', 'Name')}<th>Team</th><th>Type</th>${cell('start', 'Dates')}${cell('days', 'Days')}<th>Status</th>`,
    );
    expect(html.match(/aria-sort/g)).toHaveLength(1);
  });
});

describe('marking my own requests', () => {
  /** The table rows of the list page, without the heading row. */
  const rows = async (cookie: string) => {
    const html = await (await request('/', { headers: { cookie } })).text();
    const body = /<tbody>([\s\S]*)<\/tbody>/.exec(html)![1]!;
    return body.match(/<tr[^>]*>[\s\S]*?<\/tr>/g)!;
  };

  const marked = '<tr class="mine">\n<td><a href="/people/2">Ben Okafor</a> <span class="you">you</span></td>';

  /** Two requests of person 2, one of person 3 and one of person 1. */
  const addRequests = () => {
    store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04' });
    store.addRequest({ personId: 3, startDate: '2027-01-05', endDate: '2027-01-05' });
    store.addRequest({ personId: 1, startDate: '2027-01-06', endDate: '2027-01-06' });
    store.addRequest({ personId: 2, startDate: '2027-01-07', endDate: '2027-01-07' });
  };

  it.each(['', 'act_as=2', 'act_as=99'])('reads the people once for the list page with the cookie %j', async (cookie) => {
    const listPeople = vi.spyOn(store, 'listPeople');
    expect((await request('/', { headers: { cookie } })).status).toBe(200);
    expect(listPeople).toHaveBeenCalledTimes(1);
  });

  it('marks every row of the chosen person and no other', async () => {
    addRequests();
    const [first, second, third, last] = await rows('act_as=2');
    for (const row of [first, last]) expect(row).toContain(marked);
    for (const row of [second, third]) {
      expect(row!.startsWith('<tr>')).toBe(true);
      expect(row).not.toContain('class="you"');
    }
  });

  it('matches by person id, not by name', () => {
    const own = store.addRequest({ personId: 2, ...week });
    const namesake = { ...own, id: own.id + 1, personId: 7 };
    const html = requestListPage([own, namesake], store.listPeople(), 2, { sort: 'start', chosenId: 2 });
    expect(html.match(/<tr class="mine">/g)).toHaveLength(1);
    expect(html.match(/<span class="you">/g)).toHaveLength(1);
  });

  it.each(['', 'act_as=99', 'act_as=abc'])('marks no row with the cookie %j', async (cookie) => {
    addRequests();
    store.addRequest({ personId: 4, ...week });
    for (const row of await rows(cookie)) {
      expect(row.startsWith('<tr>')).toBe(true);
      expect(row).not.toContain('class="you"');
    }
  });

  it('keeps the order of the rows', async () => {
    addRequests();
    const dates = async (cookie: string) =>
      (await rows(cookie)).map((row) => /datetime="([^"]*)"/.exec(row)![1]);
    const order = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
    expect(await dates('')).toEqual(order);
    expect(await dates('act_as=2')).toEqual(order);
  });

  it('gives marked rows their own background and keeps "you" in one piece', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('tr.mine { background: #e8f1fb; }');
    expect(html).toContain('.you { white-space: nowrap;');
  });
});

describe('the list filtered by person', () => {
  it('keeps the person when the order changes, and the order when the person changes', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/?sort=days&personId=2')).text();
    expect(html).toContain('<a href="/?sort=name&amp;personId=2">Name</a>');
    expect(html).toContain('<a href="/?sort=start&amp;personId=2">Dates</a>');
    expect(html).toContain('<a href="/?sort=days&amp;personId=2">Days</a>');
    expect(html).toContain('<input type="hidden" name="sort" value="days">');
  });

  it.each(['name', 'days'])('keeps the order %s in the filter form of the list', async (sort) => {
    expect(await listPage(`/?sort=${sort}`)).toContain(`<input type="hidden" name="sort" value="${sort}">`);
  });

  it.each(['/', '/?sort=start'])('has no sort field in the filter form on %s', async (path) => {
    expect(await listPage(path)).not.toContain('name="sort"');
  });

  const addTwo = () => {
    store.addRequest({ personId: 1, ...week });
    store.addRequest({ personId: 2, ...week });
  };

  it('lists the requests of that person only', async () => {
    addTwo();
    const response = await request('/?personId=2');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('>Ben Okafor</a></td>');
    expect(html).not.toContain('>Asha Verma</a></td>');
  });

  it.each(['/', '/?personId='])('lists everybody on %s', async (path) => {
    addTwo();
    const response = await request(path);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('>Asha Verma</a></td>');
    expect(html).toContain('>Ben Okafor</a></td>');
  });

  it('does not change who the reader acts as', async () => {
    const response = await request('/?personId=2', { headers: { cookie: 'act_as=3' } });
    expect(response.headers.get('set-cookie')).toBeNull();
    const html = await response.text();
    expect(html).toContain('<option value="3" selected>Carla Mendes (employee)</option>');
    expect(html).not.toContain('<option value="2" selected>Ben Okafor (employee)</option>');
  });

  it('takes the first of a repeated personId and ignores other parameters', async () => {
    addTwo();
    const html = await (await request('/?other=1&personId=2&personId=1')).text();
    expect(html).toContain('>Ben Okafor</a></td>');
    expect(html).not.toContain('>Asha Verma</a></td>');
  });

  it('has a form to choose one person or everybody', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('<form class="picker" method="get" action="/">');
    expect(html).toContain('<label for="filter-person">Show requests of</label>');
    expect(html).toContain('<button type="submit">Show</button>');
    const options = filterOptions(html);
    expect(options).toMatch(/^<option value="">Everybody<\/option>/);
    for (const person of store.listPeople()) {
      expect(options).toContain(`<option value="${person.id}">${person.name}</option>`);
    }
    expect(options).not.toContain('selected');
  });

  it('selects the person being filtered on', async () => {
    const options = filterOptions(await (await request('/?personId=2')).text());
    expect(options).toContain('<option value="2" selected>Ben Okafor</option>');
    expect(options?.match(/selected/g)).toHaveLength(1);
  });

  it('says by name that the person has no requests', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    store.addRequest({ personId: 1, ...week });
    const html = await (await request('/?personId=7')).text();
    expect(html).toContain('<p>&lt;script&gt;alert(1)&lt;/script&gt; has no leave requests.</p>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('No leave requests yet.');
  });

  const expectErrorPage = (html: string, message: string) => {
    expect(html).toContain(`<p class="error" role="alert">${message}</p>`);
    expect(filterOptions(html)).toContain('<option value="">Everybody</option>');
    expect(filterOptions(html)).not.toContain('selected');
    expect(html).not.toContain('<table');
    expect(html).not.toContain('leave requests');
  };

  it.each(['99', '9'.repeat(400)])('answers 404 for the unknown person %s', async (personId) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/?personId=${personId}`);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expectErrorPage(await response.text(), `No person has the id ${personId}`);
  });

  it.each(['abc', '-1', '0', '1.5', '%202', '2%20', '+'])('answers 400 for personId %s', async (personId) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/?personId=${personId}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expectErrorPage(await response.text(), 'personId must be a positive whole number');
  });

  it('does not echo the rejected value', async () => {
    const response = await request('/?personId=zzz%3Cb%3E');
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain('zzz');
  });

  const errorCases = [
    ['abc', 400, 'personId must be a positive whole number'],
    ['99', 404, 'No person has the id 99'],
  ] as const;

  describe.each(errorCases)('the error page for personId %s', (personId, status, message) => {
    const errorPage = async (query: string) => {
      const response = await request(`/?personId=${personId}${query}`);
      expect(response.status).toBe(status);
      const html = await response.text();
      expectErrorPage(html, message);
      return html;
    };

    it.each(['name', 'days'])('keeps the order %s in the filter form', async (sort) => {
      expect(await errorPage(`&sort=${sort}`)).toContain(`<input type="hidden" name="sort" value="${sort}">`);
    });

    it.each(['', '&sort=start'])('has no sort field with the query %j', async (query) => {
      expect(await errorPage(query)).not.toContain('name="sort"');
    });

    it('still refuses an unknown sort order', async () => {
      const response = await request(`/?personId=${personId}&sort=status`);
      expect(response.status).toBe(400);
      expect(await response.text()).toBe('Unknown sort order');
    });
  });

  it.each(['0', '-1', 'abc', '1.5', '', '01', '+1', '%201', '1e3'])('answers 400 to page %j', async (value) => {
    const response = await request(`/?page=${value}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('page must be a positive whole number');
  });

  it('takes the first page value and ignores other parameters', async () => {
    expect((await request('/?page=1&page=abc&other=x')).status).toBe(200);
    expect((await request('/?page=abc&page=1')).status).toBe(400);
  });
});

describe('person page', () => {
  const add = (personId: number, startDate: string, endDate = startDate) =>
    store.addRequest({ personId, startDate, endDate });
  const dates = (html: string) =>
    [...html.matchAll(/<td><time [^>]*datetime="([^"]*)">[^<]*<\/time>(?: to <time [^>]*datetime="([^"]*)">)?/g)].map(
      (match) => `${match[1]} ${match[2] ?? match[1]}`,
    );

  it("shows the name, the role and only that person's requests, newest start date first", async () => {
    add(2, '2027-02-01');
    add(2, '2027-01-04', '2027-01-08');
    add(3, '2027-04-05');
    add(2, '2027-02-02', '2027-02-03');
    add(2, '2027-03-01', '2027-03-02');
    const response = await request('/people/2?from=list');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    expect(html).toContain('<h1>Ben Okafor</h1>');
    expect(html).toContain('<p>Role: employee</p>');
    expect(html).toContain('<th>Dates</th><th>Days</th><th>Status</th>');
    expect(html).not.toContain('<th>Name</th>');
    expect(dates(html)).toEqual([
      '2027-03-01 2027-03-02',
      '2027-02-02 2027-02-03',
      '2027-02-01 2027-02-01',
      '2027-01-04 2027-01-08',
    ]);
    expect(html).toContain('<td>5</td>\n<td>pending</td>');
  });

  it("shows a manager's role and says when there are no requests", async () => {
    const response = await request('/people/6');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<p>Role: manager</p>');
    expect(html).toContain('No leave requests yet.');
    expect(html).not.toContain('<table');
  });

  it('keeps the plain table', async () => {
    add(2, '2027-01-04');
    const html = await (await request('/people/2')).text();
    expect(html).toContain('<table>');
    expect(html).not.toContain('class="requests"');
  });

  it('keeps showing who is acted as in the picker', async () => {
    const html = await (await request('/people/2', { headers: { cookie: 'act_as=3' } })).text();
    expect(html).toContain('<option value="3" selected>');
  });

  it('shows a name holding HTML as text in the title and heading', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    const html = await (await request('/people/7')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<title>&lt;script&gt;alert(1)&lt;/script&gt; - Leave planner</title>');
    expect(html).toContain('<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>');
  });

  it('leaves the order of the list and the API as it was', async () => {
    add(2, '2027-02-01');
    add(2, '2027-01-04');
    add(2, '2027-02-02', '2027-02-03');
    await request('/people/2');
    const oldestFirst = ['2027-01-04 2027-01-04', '2027-02-01 2027-02-01', '2027-02-02 2027-02-03'];
    expect(dates(await (await request('/')).text())).toEqual(oldestFirst);
    const json = (await (await request('/api/requests')).json()) as { startDate: string; endDate: string }[];
    expect(json.map((item) => `${item.startDate} ${item.endDate}`)).toEqual(oldestFirst);
  });

  it.each(['99', 'abc', '0', '01', '1.5'])('answers a 404 page to /people/%s', async (segment) => {
    const response = await request(`/people/${segment}`);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    expect(html).toContain('<h1>Person not found</h1>');
    expect(html).toContain('<a href="/">Back to the list</a>');
    expect(html).toContain('Acting as');
  });

  it('does not repeat the requested path on the 404 page', async () => {
    const html = await (await request('/people/nobody-here')).text();
    expect(html).not.toContain('nobody-here');
  });

  it.each([
    ['GET', '/people'],
    ['GET', '/people/'],
    ['GET', '/people/1/'],
    ['GET', '/people/1/x'],
  ])('answers the plain 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('Not found');
  });

  it('is linked from each name on the list', async () => {
    add(2, '2027-01-04');
    add(3, '2027-02-01');
    const html = await (await request('/')).text();
    expect(html).toContain('<td><a href="/people/2">Ben Okafor</a></td>');
    expect(html).toContain('<td><a href="/people/3">Carla Mendes</a></td>');
  });

  it('shows a name holding HTML as text inside the link on the list', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<script>alert(1)</script>');
    add(7, '2027-01-04');
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<a href="/people/7">&lt;script&gt;alert(1)&lt;/script&gt;</a>');
  });

  it('lets a very long name wrap in the heading', async () => {
    const html = await (await request('/people/2')).text();
    expect(html).toContain('h1 { font-size: 1.4rem; overflow-wrap: anywhere; }');
  });
});

const htmlResponses: [string, () => Promise<Response>, number][] = [
  ['GET /', () => request('/'), 200],
  ['GET /requests/new', () => request('/requests/new'), 200],
  ['GET /calendar', () => request('/calendar?month=2027-01'), 200],
  ['GET /people/1', () => request('/people/1'), 200],
  ['a rejected POST /requests', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
];

/** The policy as a map from each directive to its sources. */
const directives = (policy: string) =>
  new Map(
    policy.split(';').map((part) => {
      const [name = '', ...sources] = part.trim().split(/\s+/);
      return [name, sources] as [string, string[]];
    }),
  );

describe('security headers', () => {
  it.each(htmlResponses)('allow only its own styles and no script on %s', async (_name, get) => {
    const response = await get();
    const header = response.headers.get('content-security-policy') ?? '';
    const policy = directives(header);
    expect(policy.get('default-src')).toEqual(["'none'"]);
    expect([...policy.keys()].filter((name) => name.startsWith('script-src'))).toEqual([]);
    expect(header).not.toContain("'unsafe-inline'");
    expect(header).not.toContain("'unsafe-eval'");
    expect(policy.get('img-src')).toEqual(["'self'"]);
    expect(policy.get('form-action')).toEqual(["'self'"]);
    expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'none'"]);

    // The hash is worked out from the page as received, not from the constant in html.ts.
    const html = await response.text();
    expect(html.match(/<style/g)).toHaveLength(1);
    const styles = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    expect(styles).not.toBe('');
    const hash = createHash('sha256').update(styles, 'utf8').digest('base64');
    expect(policy.get('style-src')).toEqual([`'sha256-${hash}'`]);
  });

  it.each(htmlResponses)('are sent with %s', async (_name, get, status) => {
    const response = await get();
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('same-origin');
  });

  it.each(['/api/people', '/health', '/nothing'])('are not added to %s', async (path) => {
    const response = await request(path);
    for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) {
      expect(response.headers.get(name)).toBeNull();
    }
  });

  it('are not added to a redirect', async () => {
    const response = await postForm('/act-as', { personId: '2' });
    expect(response.status).toBe(303);
    for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) {
      expect(response.headers.get(name)).toBeNull();
    }
  });
});

describe('API', () => {
  it('lists people', async () => {
    const response = await request('/api/people');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(store.listPeople());
  });

  it('gives every person a team next to id, name and role', async () => {
    const people = await (await request('/api/people')).json();
    expect(people).toHaveLength(6);
    expect(people[0]).toEqual({ id: 1, name: 'Asha Verma', role: 'employee', team: 'Maple', allowanceDays: 25 });
    expect(people[5]).toEqual({ id: 6, name: 'Farid Haddad', role: 'manager', team: 'Cedar', allowanceDays: 25 });
    expect(people.map((person: { team: string }) => person.team)).toEqual([
      'Maple',
      'Maple',
      'Maple',
      'Cedar',
      'Cedar',
      'Cedar',
    ]);
  });

  it('gives each person an allowance of 25 days', async () => {
    const response = await request('/api/people');
    expect(response.status).toBe(200);
    const people = (await response.json()) as { allowanceDays: unknown }[];
    expect(people.map((person) => person.allowanceDays)).toEqual([25, 25, 25, 25, 25, 25]);
  });

  it('lists requests, all or for one person', async () => {
    const one = store.addRequest({ personId: 1, ...week });
    const two = store.addRequest({ personId: 2, ...week });
    expect(await (await request('/api/requests')).json()).toEqual([one, two]);
    expect(await (await request('/api/requests?personId=2')).json()).toEqual([two]);
  });

  it('lists the requests of one team, by start date and then id', async () => {
    const later = store.addRequest({ personId: 2, startDate: monday(1), endDate: monday(1) });
    store.addRequest({ personId: 4, ...week });
    const first = store.addRequest({ personId: 1, ...week });
    const second = store.addRequest({ personId: 3, ...week });
    const response = await request('/api/requests?team=Maple');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([first, second, later]);
  });

  it('combines team with personId', async () => {
    const maple = store.addRequest({ personId: 2, ...week });
    store.addRequest({ personId: 4, ...week });
    const inside = await request('/api/requests?team=Maple&personId=2');
    expect(inside.status).toBe(200);
    expect(await inside.json()).toEqual([maple]);
    const outside = await request('/api/requests?team=Maple&personId=4');
    expect(outside.status).toBe(200);
    expect(await outside.json()).toEqual([]);
  });

  it.each(['Birch', '', 'maple', '%20Maple', 'Maple%20'])('lists nothing for the team %j', async (team) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/api/requests?team=${team}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it('percent-decodes the team name', async () => {
    const one = store.addRequest({ personId: 1, ...week });
    expect(await (await request('/api/requests?team=M%61ple')).json()).toEqual([one]);
  });

  it('refuses a malformed personId when team is given', async () => {
    const response = await request('/api/requests?team=Maple&personId=abc');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'personId must be a positive whole number' });
  });

  it('takes the first team when it is given twice', async () => {
    const maple = store.addRequest({ personId: 1, ...week });
    const cedar = store.addRequest({ personId: 4, ...week });
    expect(await (await request('/api/requests?team=Maple&team=Cedar')).json()).toEqual([maple]);
    expect(await (await request('/api/requests?team=Cedar&team=Maple')).json()).toEqual([cedar]);
  });

  it('lists more than 50 requests, all or for one person', async () => {
    for (let i = 0; i < 51; i++) store.addRequest({ personId: 1, startDate: monday(i), endDate: monday(i) });
    for (const path of ['/api/requests', '/api/requests?personId=1']) {
      expect(await (await request(path)).json()).toHaveLength(51);
    }
  });

  it.each(['abc', '', '-1'])('refuses to list for personId %j', async (personId) => {
    const response = await request(`/api/requests?personId=${personId}`);
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty('error');
  });

  it.each([
    ['several days', week],
    ['a single day', { startDate: '2027-01-04', endDate: '2027-01-04' }],
  ])('keeps ISO dates for %s', async (_name, dates) => {
    const added = await postJson(JSON.stringify({ personId: 4, ...dates }));
    expect(await added.json()).toMatchObject(dates);
    expect(await (await request('/api/requests')).json()).toMatchObject([dates]);
  });

  it('adds a request', async () => {
    const response = await postJson(JSON.stringify({ personId: 4, ...week }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(store.listRequests()[0]);
  });

  it.each(['holiday', 'sick', 'other'])('adds and returns the type %s', async (type) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, type }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ type });
    expect(await (await request('/api/requests')).json()).toMatchObject([{ type }]);
  });

  it('adds a request without a type as holiday', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ type: 'holiday' });
  });

  it.each([null, '', 'Sick', 7])('refuses the type %j and stores nothing', async (type) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, type }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Type must be holiday, sick or other' });
    expect(store.listRequests()).toEqual([]);
  });

  it.each([
    [{ personId: 1, endDate: 'x' }, 'End date must be a real date as YYYY-MM-DD'],
    [{ personId: 99 }, 'Type must be holiday, sick or other'],
  ])('reports one error for a bad type with %j', async (wrong, error) => {
    const response = await postJson(JSON.stringify({ ...week, type: 'x', ...wrong }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
  });

  it('returns one request as it is in the list', async () => {
    store.addRequest({ personId: 1, ...week });
    const two = store.addRequest({ personId: 2, ...week });
    const listed = (await (await request('/api/requests')).json()) as { id: number }[];
    for (const path of [`/api/requests/${two.id}`, `/api/requests/${two.id}?x=1`]) {
      const response = await request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(await response.json()).toEqual(listed.find((item) => item.id === two.id));
    }
  });

  it.each(['99', '123456789012345678901'])('answers 404 naming the unknown id %s', async (id) => {
    for (const query of ['', '?x=1']) {
      const response = await request(`/api/requests/${id}${query}`);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: `No request has the id ${id}` });
    }
  });

  it.each(['abc', '0', '-1', '1.5', '01'])('answers 400 to the request id %j', async (id) => {
    for (const query of ['', '?x=1']) {
      const response = await request(`/api/requests/${id}${query}`);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'id must be a positive whole number' });
    }
  });

  it('answers 400 to an overlapping request', async () => {
    store.addRequest({ personId: 4, ...week });
    const response = await postJson(JSON.stringify({ personId: 4, ...week }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: taken });
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['no note', undefined, null],
    ['a null note', null, null],
    ['an empty note', '', null],
    ['a blank note', '   ', null],
    ['a note with spaces around it', '  Moving house  ', 'Moving house'],
    ['a note of 200 emoji', '😀'.repeat(200), '😀'.repeat(200)],
    ['a note holding HTML', '<b>&</b>', '<b>&</b>'],
  ])('adds and lists %s', async (_name, note, stored) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, note }));
    expect(response.status).toBe(201);
    expect(await response.json()).toHaveProperty('note', stored);
    expect(await (await request('/api/requests')).json()).toMatchObject([{ note: stored }]);
  });

  it.each([
    ['a'.repeat(201), 'Note can be at most 200 characters'],
    [7, 'Note must be text'],
    ['a\nb', 'Note must be a single line without control characters'],
    ['a\u0000b', 'Note must be a single line without control characters'],
  ])('refuses the note %j and saves nothing', async (note, error) => {
    const response = await postJson(JSON.stringify({ personId: 1, ...week, note }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(store.listRequests()).toEqual([]);
  });

  const oneDay = { personId: 4, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon'])('adds half a day in the %s', async (dayPart) => {
    const response = await postJson(JSON.stringify({ ...oneDay, dayPart }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ dayPart, days: 0.5 });
    expect(store.listRequests()).toMatchObject([{ dayPart, days: 0.5 }]);
  });

  it('accepts the other half of a day and refuses the same half', async () => {
    const send = (dayPart: string) => postJson(JSON.stringify({ ...oneDay, dayPart }));
    expect((await send('morning')).status).toBe(201);
    expect((await send('afternoon')).status).toBe(201);
    const response = await send('morning');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'This person already has a request from 2027-01-04 to 2027-01-04 that shares a day with this one',
    });
    expect(store.listRequests()).toHaveLength(2);
  });

  it.each([{}, { dayPart: null }])('adds whole days with %j', async (part) => {
    const response = await postJson(JSON.stringify({ personId: 4, ...week, ...part }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ dayPart: null, days: 5 });
  });

  it.each([
    [{ ...oneDay, endDate: '2027-01-05', dayPart: 'morning' }, 'Half a day needs the same first and last day'],
    [{ ...oneDay, dayPart: 'evening' }, 'Part of the day must be morning or afternoon'],
    [{ ...oneDay, dayPart: '' }, 'Part of the day must be morning or afternoon'],
    [{ ...oneDay, startDate: '2027-01-09', endDate: '2027-01-09', dayPart: 'morning' }, 'The period has no working day'],
  ])('refuses %j and stores nothing', async (input, error) => {
    const response = await postJson(JSON.stringify(input));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(store.listRequests()).toEqual([]);
  });

  it.each([
    ['bad JSON', '{"personId":'],
    ['an empty body', ''],
    ['JSON that is not an object', '7'],
    ['an unknown person', JSON.stringify({ personId: 99, ...week })],
  ])('answers 400 to %s', async (_name, body) => {
    const response = await postJson(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a start too far ahead', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...tooLate }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: tooLateMessage });
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses 91 days and stores nothing', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...tooLong }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: tooLongMessage });
    expect(store.listRequests()).toEqual([]);
  });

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
});

describe('public holidays', () => {
  const holidayWeek = { startDate: '2027-01-25', endDate: '2027-01-29' };
  const closed = { startDate: '2027-01-01', endDate: '2027-01-03' };

  it('reports the same count on the list page and from the API', async () => {
    const posted = await postJson(JSON.stringify({ personId: 1, ...holidayWeek }));
    expect(posted.status).toBe(201);
    expect(await posted.json()).toMatchObject({ days: 4 });
    expect(await (await request('/api/requests')).json()).toMatchObject([{ days: 4 }]);
    expect(await (await request('/')).text()).toContain('<td>4</td>');
  });

  it('refuses a period with no working day on the form', async () => {
    const response = await postForm('/requests', closed);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('The period has no working day');
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a period with no working day through the API', async () => {
    const response = await postJson(JSON.stringify({ personId: 1, ...closed }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The period has no working day' });
    expect(store.listRequests()).toEqual([]);
  });
});

describe('coming holidays', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // Only the date is faked, so the server and fetch keep their real timers.
  const on = (now: string) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
  };

  const newPage = async () => (await request('/requests/new')).text();
  const formError = async () =>
    (await postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' })).text();

  it.each([
    ['the new page', newPage],
    ['the form shown with an error', formError],
  ])('lists holidays from today on, in date order, on %s', async (_name, load) => {
    on('2027-01-26T23:59:59Z');
    const html = await load();
    expect(html).toContain('Coming public holidays');
    expect(html).not.toContain('2027-01-01');
    expect(html).not.toContain('New Year');
    const places = [
      '<span class="date">2027-01-26</span> Republic Day',
      '<span class="date">2027-03-26</span> Good Friday',
      '<span class="date">2027-12-24</span> Christmas holiday',
    ].map((text) => html.indexOf(text));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(html.indexOf('</form>', html.indexOf('action="/requests"'))).toBeLessThan(places[0]!);
  });

  it('escapes the names', async () => {
    on('2026-12-31T00:00:00Z');
    expect(await newPage()).toContain('New Year&#39;s Day');
  });

  it('says when none is left', async () => {
    on('2027-12-25T00:00:00Z');
    const html = await newPage();
    expect(html).toContain('No coming holidays are listed.');
    expect(html).not.toContain('Christmas holiday');
  });

  it('lets a long name wrap on a narrow page', async () => {
    expect(await newPage()).toContain('.holidays li { overflow-wrap: anywhere; }');
  });

  it('shows the holidays heading smaller than the page title', async () => {
    const html = await newPage();
    const size = (tag: string) => Number(new RegExp(`${tag} \\{ font-size: ([\\d.]+)rem;`).exec(html)?.[1]);
    expect(size('h2')).toBeLessThan(size('h1'));
  });
});

describe('CSV export', () => {
  const header = '\uFEFFName,First day,Last day,Days,Type,Status\r\n';
  // response.text() would drop the byte order mark, so read the bytes.
  const text = async (response: Response) =>
    new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());

  it('downloads all requests as leave.csv', async () => {
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02', type: 'sick' });
    store.addRequest({ personId: 1, ...week });
    const response = await request('/export.csv');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="leave.csv"');
    expect(await text(response)).toBe(
      `${header}"Asha Verma",2027-01-04,2027-01-08,5,holiday,pending\r\n"Ben Okafor",2027-02-01,2027-02-02,2,sick,pending\r\n`,
    );
  });

  it('answers 500, not a broken download, when the requests cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const read = vi.spyOn(store, 'listRequests').mockImplementation(() => {
      throw new Error('database is gone');
    });
    const response = await request('/export.csv');
    expect(response.status).toBe(500);
    expect(response.headers.get('content-disposition')).toBeNull();
    read.mockRestore();
    log.mockRestore();
  });

  it('holds only the header row when nothing matches', async () => {
    store.addRequest({ personId: 1, ...week });
    expect(await text(await request('/export.csv?from=2027-03-01'))).toBe(header);
  });

  it.each([
    ['from=2027-01-08&to=2027-01-08', true],
    ['from=2027-01-09', false],
    ['to=2027-01-04', true],
    ['to=2027-01-03', false],
  ])('applies the period %s', async (query, included) => {
    store.addRequest({ personId: 1, ...week });
    const response = await request(`/export.csv?${query}`);
    expect(response.status).toBe(200);
    expect((await text(response)).includes('Asha Verma')).toBe(included);
  });

  it.each([
    ['from=', 'from must be a real date as YYYY-MM-DD'],
    ['from=2027-02-30', 'from must be a real date as YYYY-MM-DD'],
    ['to=tomorrow', 'to must be a real date as YYYY-MM-DD'],
    ['from=2027-02-02&to=2027-02-01', 'to must not be before from'],
  ])('refuses %s', async (query, message) => {
    const response = await request(`/export.csv?${query}`);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBeNull();
    expect(await response.text()).toBe(message);
  });
});

describe('calendar feed', () => {
  const read = async (path = '/leave.ics') => (await request(path)).text();

  it('serves the requests of everyone as a calendar', async () => {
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

  it('keeps pending and approved requests and leaves out declined and cancelled ones', async () => {
    // Persons 2 to 5 have the manager 6.
    const [pending, approved, declined, cancelled] = [2, 3, 4, 5].map((personId) => store.addRequest({ personId, ...week }));
    store.answerRequest(approved!.id, 'approved', 6);
    store.answerRequest(declined!.id, 'declined', 6);
    store.cancelRequest(cancelled!.id, 5);
    const body = await read();
    expect(body.match(/^UID:.*$/gm)?.map((line) => line.trim())).toEqual([
      `UID:leave-${pending!.id}@leave-planner`,
      `UID:leave-${approved!.id}@leave-planner`,
    ]);
    expect(body).not.toContain('STATUS');
  });

  it('says in the title which half of a day is taken', async () => {
    const { personName } = store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-04', dayPart: 'morning' });
    expect(await read()).toContain(`\r\nSUMMARY:${personName}\\, morning\r\n`);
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

describe('the rest', () => {
  it('answers the health check', async () => {
    const response = await request('/health');
    expect(response.status).toBe(200);
    // toEqual also fails on any further field, and on a number written as a string.
    expect(await response.json()).toEqual({ ok: true, version, schema: newestMigration });
  });

  it('keeps the schema number it read when the app was created', async () => {
    db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES ('999_later.sql', datetime('now'))").run();
    expect(await (await request('/health')).json()).toEqual({ ok: true, version, schema: newestMigration });
  });

  it('is created on a database with no migration and answers schema 0', async () => {
    const empty = new DatabaseSync(':memory:');
    const app = createApp(new LeaveStore(empty), () => {});
    await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
    try {
      const response = await fetch(`http://127.0.0.1:${(app.address() as AddressInfo).port}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true, version, schema: 0 });
    } finally {
      app.closeAllConnections();
      await new Promise((resolve) => app.close(resolve));
      empty.close();
    }
  });

  it.each([
    ['GET', '/nothing'],
    ['GET', '//'],
  ])('answers 404 to %s %s', async (method, path) => {
    expect((await request(path, { method })).status).toBe(404);
  });

  it.each([
    ['GET', '/api/nothing'],
    ['GET', '/api/'],
    ['GET', '/api/requests/'],
    ['GET', '/api/requests/1/x'],
    ['GET', '/api/nothing?x=1'],
    ['POST', '/api/nothing'],
    ['PUT', '/api/nothing'],
    ['DELETE', '/api/nothing'],
  ])('answers a JSON 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await response.text()).toBe('{"error":"Not found"}');
  });

  it('answers a JSON 404 without a body to HEAD under /api/', async () => {
    const response = await request('/api/nothing', { method: 'HEAD' });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await response.text()).toBe('');
  });

  it.each([
    ['GET', '/nothing'],
    ['GET', '/api'],
    ['GET', '/apix'],
    ['GET', '/API/x'],
    ['GET', '//api/x'],
  ])('answers a plain-text 404 to %s %s', async (method, path) => {
    const response = await request(path, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('Not found');
  });

  it.each(['/requests', '/act-as', '/api/requests', '/api/requests/1/decision', '/requests/1/decision', '/api/requests/1/cancel', '/requests/1/cancel'])('answers 413 to a body over 16 KB on %s', async (path) => {
    const response = await request(path, { method: 'POST', body: 'x'.repeat(16 * 1024 + 1) });
    expect(response.status).toBe(413);
    expect(store.listRequests()).toEqual([]);
  });

  it('reads a body of exactly 16 KB', async () => {
    const json = JSON.stringify({ personId: 1, ...week });
    expect((await postJson(json.padEnd(16 * 1024))).status).toBe(201);
  });
});

describe('wrong method', () => {
  const table: [string, string][] = [
    ['/', 'GET'],
    ['/?sort=name', 'GET'],
    ['/calendar', 'GET'],
    ['/report', 'GET'],
    ['/requests/new', 'GET'],
    ['/requests', 'POST'],
    ['/act-as', 'POST'],
    ['/export.csv', 'GET'],
    ['/leave.ics', 'GET'],
    ['/health', 'GET'],
    ['/favicon.svg', 'GET'],
    ['/favicon.ico', 'GET'],
    ['/people/1', 'GET'],
    ['/people/999', 'GET'],
    ['/people/abc', 'GET'],
    ['/requests/1/decision', 'POST'],
    ['/requests//decision', 'POST'],
    ['/requests/1/cancel', 'POST'],
    ['/api/requests/1/cancel', 'POST'],
    ['/api/people', 'GET'],
    ['/api/requests', 'GET, POST'],
    ['/api/requests?personId=1', 'GET, POST'],
    ['/api/requests/1', 'GET'],
    ['/api/requests/999', 'GET'],
    ['/api/requests/abc', 'GET'],
    ['/api/requests/1/decision', 'POST'],
    ['/api/requests//decision', 'POST'],
  ];

  const expectBody = async (response: Response, path: string, message: string) => {
    const api = path.startsWith('/api/');
    expect(response.headers.get('content-type')).toBe(`${api ? 'application/json' : 'text/plain'}; charset=utf-8`);
    expect(await response.text()).toBe(api ? JSON.stringify({ error: message }) : message);
  };

  it.each(table)('answers 405 on %s, allowing %s', async (path, allow) => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      if (allow.split(', ').includes(method)) continue;
      const response = await request(path, { method });
      expect(response.status, method).toBe(405);
      expect(response.headers.get('allow'), method).toBe(allow);
      await expectBody(response, path, 'Method not allowed');
    }
  });

  it.each(table)('keeps the 404 for HEAD and OPTIONS on %s', async (path) => {
    for (const method of ['HEAD', 'OPTIONS']) {
      const response = await request(path, { method });
      expect(response.status, method).toBe(404);
      expect(response.headers.get('allow'), method).toBeNull();
    }
  });

  it.each([
    '/nothing',
    '/requests/',
    '/requests/1',
    '/people/',
    '/people/1/',
    '/health/',
    '/api/nothing',
    '/api/people/',
    '/api/requests/',
    '/api/requests/1/x',
  ])('answers 404 without Allow on %s, whatever the method', async (path) => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await request(path, { method });
      expect(response.status, method).toBe(404);
      expect(response.headers.get('allow'), method).toBeNull();
      await expectBody(response, path, 'Not found');
    }
  });

  it.each(['/people/999', '/api/requests/999', '/?personId=99'])('sends no Allow with the 404 of %s', async (path) => {
    const response = await request(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('allow')).toBeNull();
  });

  it.each(['/requests', '/api/requests'])('answers 405 to a body over 16 KB on PUT %s', async (path) => {
    const response = await request(path, { method: 'PUT', body: 'x'.repeat(16 * 1024 + 1) });
    expect(response.status).toBe(405);
  });

  it('changes no data and sets no cookie', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const before = store.listRequests();
    const json = { 'content-type': 'application/json' };
    const attempts: [string, RequestInit][] = [
      ['/act-as', { method: 'PUT', body: new URLSearchParams({ personId: '6' }) }],
      ['/requests', { method: 'PUT', body: new URLSearchParams(tooLate) }],
      ['/requests', { method: 'PATCH', body: new URLSearchParams(week) }],
      ['/api/requests', { method: 'PUT', headers: json, body: JSON.stringify({ personId: 1, ...week }) }],
      [`/api/requests/${id}`, { method: 'DELETE' }],
      [`/api/requests/${id}/decision`, { method: 'PUT', headers: json, body: '{"decision":"approved","actorId":6}' }],
      [`/requests/${id}/decision`, { method: 'PUT', headers: { cookie: 'act_as=6' }, body: new URLSearchParams({ decision: 'approved' }) }],
    ];
    for (const [path, init] of attempts) {
      const response = await request(path, init);
      expect(response.status, path).toBe(405);
      expect(response.headers.get('set-cookie'), path).toBeNull();
    }
    expect(store.listRequests()).toEqual(before);
  });
});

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
    expect((await logged(1)).map(what)).toEqual(['POST /health 405']);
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

  it('logs - as the status when the client leaves before an answer', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = httpRequest(`${base}/api/requests`, { method: 'POST', headers: { 'content-length': '100' } });
    client.on('error', () => {});
    server.once('request', () => client.destroy());
    client.write('{"personId":');
    await vi.waitFor(() => expect(errors).toHaveBeenCalled());
    expect((await logged(1)).map(what)).toEqual(['POST /api/requests -']);
  });
});

describe('API decisions', () => {
  const decide = (id: number | string, body: string, type = 'application/json') =>
    request(`/api/requests/${id}/decision`, { method: 'POST', body, headers: { 'content-type': type } });
  const approve = JSON.stringify({ decision: 'approved', actorId: 6 });
  const add = (personId = 2) => store.addRequest({ personId, ...week }).id;

  it.each(['approved', 'declined'])('sets %s and returns the request', async (decision) => {
    const id = add();
    const response = await decide(id, JSON.stringify({ decision, actorId: 6 }));
    expect(response.status).toBe(200);
    const updated = await response.json();
    expect(updated).toMatchObject({ id, status: decision });
    expect(await (await request('/api/requests')).json()).toEqual([updated]);
  });

  it('answers 413 with a JSON error to a body over 16 KB', async () => {
    const response = await decide(add(), 'x'.repeat(16 * 1024 + 1));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: 'The request body is too large' });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('accepts a charset on the content type', async () => {
    expect((await decide(add(), approve, 'Application/JSON; charset=utf-8')).status).toBe(200);
  });

  it.each([
    ['not JSON', '{"decision":'],
    ['empty', ''],
    ['a number', '7'],
    ['null', 'null'],
    ['an array', '[]'],
    ['a wrong decision', JSON.stringify({ decision: 'maybe', actorId: 6 })],
    ['without actorId', JSON.stringify({ decision: 'approved' })],
    ['with a text actorId', JSON.stringify({ decision: 'approved', actorId: '6' })],
  ])('answers 400 to a body that is %s', async (_name, body) => {
    const response = await decide(add(), body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([1, 99])('answers 403 to actor %d', async (actorId) => {
    const response = await decide(add(), JSON.stringify({ decision: 'approved', actorId }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it("answers 403 to the manager's own request", async () => {
    expect((await decide(add(6), approve)).status).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('answers 409 to a second answer and keeps the first', async () => {
    const id = add();
    await decide(id, approve);
    const response = await decide(id, JSON.stringify({ decision: 'declined', actorId: 6 }));
    expect(response.status).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'approved' }]);
  });

  it.each(['999', '0', '-1', '1.5', 'abc', ''])('answers 404 to the id %j', async (id) => {
    const response = await decide(id, approve);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'application/jsonx'])(
    'answers 415 to the content type %s',
    async (type) => {
      expect((await decide(add(), approve, type)).status).toBe(415);
      expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
    },
  );

  it('answers 415 without a content type', async () => {
    const id = add();
    const body = new TextEncoder().encode(approve);
    expect((await request(`/api/requests/${id}/decision`, { method: 'POST', body })).status).toBe(415);
  });
});

describe('page decisions', () => {
  const add = (personId = 2) => store.addRequest({ personId, ...week }).id;
  const answer = (id: number | string, fields: Record<string, string>, cookie = 'act_as=6') =>
    postForm(`/requests/${id}/decision`, fields, cookie);

  it.each(['approved', 'declined'])('sets %s and goes to the list', async (decision) => {
    const response = await answer(add(), { decision });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(await (await request('/')).text()).toContain(`<td><span class="status status-${decision}">${decision}</span></td>`);
    expect(await (await request('/api/requests')).json()).toMatchObject([{ status: decision }]);
  });

  it.each(['act_as=1', ''])('takes the actor from the cookie %j, not the form', async (cookie) => {
    const response = await answer(add(), { decision: 'approved', actorId: '6', personId: '6' }, cookie);
    expect(response.status).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([
    ['a wrong decision', 2, { decision: 'maybe' }, 400],
    ['no decision', 2, {} as Record<string, string>, 400],
    ["the manager's own request", 6, { decision: 'approved' }, 403],
  ])('refuses %s', async (_name, personId, fields, status) => {
    const response = await answer(add(personId), fields);
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).not.toBe('');
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['999', 'abc', '0'])('answers 404 to the id %j', async (id) => {
    const response = await answer(id, { decision: 'approved' });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('answers 409 to a second answer and keeps the first', async () => {
    const id = add();
    await answer(id, { decision: 'approved' });
    const response = await answer(id, { decision: 'declined' });
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(store.listRequests()).toMatchObject([{ status: 'approved' }]);
  });
});

describe('decision buttons', () => {
  const list = async (personId: number) =>
    (await request('/', { headers: { cookie: `act_as=${personId}` } })).text();

  it("shows a manager both buttons for another person's pending request", async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const html = await list(6);
    expect(html).toContain(`<form class="decide" method="post" action="/requests/${id}/decision">`);
    for (const [value, label] of [['approved', 'Approve'], ['declined', 'Decline']]) {
      expect(html).toContain(
        `<button type="submit" name="decision" value="${value}" aria-label="${label} Ben Okafor, 2027-01-04 to 2027-01-08">${label}</button>`,
      );
    }
  });

  it('names the half of the day in the buttons of both halves', async () => {
    for (const dayPart of ['morning', 'afternoon']) {
      store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04', dayPart });
    }
    const html = await list(6);
    for (const dayPart of ['morning', 'afternoon']) {
      expect(html).toContain(`aria-label="Approve Ben Okafor, 2027-01-04 to 2027-01-04, ${dayPart}"`);
      expect(html).toContain(`aria-label="Decline Ben Okafor, 2027-01-04 to 2027-01-04, ${dayPart}"`);
    }
  });

  it('shows an employee no button', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await list(1);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td><span class="status status-pending">pending</span></td>');
  });

  it('shows no button for an answered request', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    store.answerRequest(id, 'approved', 6);
    const html = await list(6);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td><span class="status status-approved">approved</span></td>');
  });

  it('shows a manager no button for their own request', async () => {
    store.addRequest({ personId: 6, ...week });
    expect(await list(6)).not.toContain('name="decision"');
  });

  it('escapes the name in the button label', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('"><img>');
    store.addRequest({ personId: 7, ...week });
    const html = await list(6);
    expect(html).not.toContain('<img>');
    expect(html).toContain('aria-label="Approve &quot;&gt;&lt;img&gt;, 2027-01-04 to 2027-01-08"');
  });

  it('lets the buttons wrap inside the table', async () => {
    expect(await list(6)).toContain('form.decide { display: flex; flex-wrap: wrap;');
  });
});

describe('status labels', () => {
  const label = (kind: string, word: string) => `<span class="status status-${kind}">${word}</span>`;
  const setStatus = (id: number, status: string) =>
    db.prepare('UPDATE leave_requests SET status = ? WHERE id = ?').run(status, id);

  it.each(['pending', 'approved', 'declined'])('labels a %s request with its own class', async (status) => {
    setStatus(store.addRequest({ personId: 2, ...week }).id, status);
    expect(await listPage('/')).toContain(`<td>${label(status, status)}</td>`);
  });

  it.each([
    ['cancelled', 'cancelled'],
    ['constructor', 'constructor'],
    ['Pending', 'Pending'],
    ['"><script>', '&quot;&gt;&lt;script&gt;'],
  ])('shows the unknown status %j, escaped, in the neutral label', async (status, shown) => {
    setStatus(store.addRequest({ personId: 2, ...week }).id, status);
    const html = await listPage('/');
    expect(html).toContain(`<td>${label('unknown', shown)}</td>`);
    expect(html).not.toContain('<script>');
  });

  it('keeps the buttons after the label in the same cell', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html).toContain(
      `<td>${label('pending', 'pending')}\n<form class="decide" method="post" action="/requests/${id}/decision">`,
    );
    expect(html).toMatch(/>Approve<\/button><button [^>]*>Decline<\/button><\/form><\/td>/);
  });

  /** The text and background colour of each label, read from the served styles. */
  const colours = async () => {
    const html = await listPage('/');
    return ['pending', 'approved', 'declined', 'unknown'].map((kind) => {
      const rule = new RegExp(`\\.status-${kind} \\{ color: (#[0-9a-f]{6}); background: (#[0-9a-f]{6}); \\}`).exec(html);
      expect(rule, kind).not.toBeNull();
      return { kind, text: rule![1]!, background: rule![2]! };
    });
  };

  /** WCAG relative luminance of a #rrggbb colour. */
  const luminance = (colour: string) => {
    const [red, green, blue] = [1, 3, 5].map((at) => {
      const part = parseInt(colour.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };

  it('gives each label its own text and background colour', async () => {
    const all = await colours();
    expect(new Set(all.map((colour) => colour.text)).size).toBe(4);
    expect(new Set(all.map((colour) => colour.background)).size).toBe(4);
  });

  it('keeps every label at a contrast of at least 4.5 to 1', async () => {
    for (const { kind, text, background } of await colours()) {
      const [dark, light] = [luminance(text), luminance(background)].sort((a, b) => a - b);
      expect((light! + 0.05) / (dark! + 0.05), kind).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps a known label in one piece and lets an unknown one wrap', async () => {
    const html = await listPage('/');
    expect(html).toContain('.status { display: inline-block; padding: 0 0.3em; border-radius: 0.4em; overflow-wrap: anywhere; }');
    expect(html).toContain('.status-pending, .status-approved, .status-declined { white-space: nowrap; }');
  });
});

describe('skip link', () => {
  const link = '<a class="skip" href="#content">Skip to content</a>';

  it.each([
    ['the list', () => request('/'), 200],
    ['the filter error', () => request('/?personId=abc'), 400],
    ['a page past the last', () => request('/?page=2'), 200],
    ['the new request form', () => request('/requests/new'), 200],
    ['the new request form with an error', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
    ['the calendar', () => request('/calendar'), 200],
    ['the calendar error', () => request('/calendar?month=bad'), 400],
    ['a person', () => request('/people/2'), 200],
    ['person not found', () => request('/people/99'), 404],
  ] as const)('is the first link of %s and leads to main', async (_name, load, status) => {
    const response = await load();
    expect(response.status).toBe(status);
    const html = await response.text();
    expect(/<a\b[^>]*>[^<]*<\/a>/.exec(html)?.[0]).toBe(link);
    expect(html).toContain(`<body>\n${link}\n<header>`);
    expect(html.match(/\sid="content"/g)).toHaveLength(1);
    expect(html.match(/<main\b[^>]*>/g)).toEqual(['<main id="content" tabindex="-1">']);
  });

  it('is clipped out of view only while it does not have the focus', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain(
      '.skip:not(:focus) { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }',
    );
    // No other .skip rule exists, so with the focus the link shows as an ordinary link.
    expect(html.match(/\.skip\b/g)).toHaveLength(1);
    // Either of these would take the link out of the tab order.
    expect(html).not.toMatch(/\.skip[^{]*\{[^}]*(display: *none|visibility: *hidden)/);
  });
});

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

describe('page cancellation', () => {
  const add = () => store.addRequest({ personId: 2, ...week }).id;
  const cancel = (id: number | string, cookie = 'act_as=2', fields: Record<string, string> = {}) =>
    postForm(`/requests/${id}/cancel`, fields, cookie);

  it('cancels and goes to the list, which still shows the request', async () => {
    const response = await cancel(add());
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(await (await request('/')).text()).toContain('>cancelled</span>');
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

describe('escapeHtml', () => {
  it('escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});

describe('paging', () => {
  it('says there are no requests, without links', async () => {
    const html = await listPage('/');
    expect(html).toContain('No leave requests yet.');
    expect(html).not.toContain('<nav aria-label="Pages">');
  });

  it('shows 50 requests on one page, without links', async () => {
    addRequests(50);
    const html = await listPage('/');
    expect(rows(html).map((row) => row.start)).toEqual(mondays(0, 50));
    expect(html).not.toContain('<nav aria-label="Pages">');
  });

  it('keeps the order and the person in the page links', async () => {
    addRequests(51);
    const html = await (await request('/?sort=days&page=2')).text();
    expect(html).toContain('<a href="/?page=1&amp;sort=days">Previous page</a>');
    const personId = store.listRequests()[0]!.personId;
    const none = await (await request(`/?personId=${personId}&page=9`)).text();
    expect(none).toMatch(new RegExp(`<a href="/\\?page=\\d+&amp;personId=${personId}">Back to the last page</a>`));
  });

  it('puts the 51st request on page 2', async () => {
    addRequests(51);
    const first = await listPage('/');
    expect(rows(first).map((row) => row.start)).toEqual(mondays(0, 50));
    expect(pageLinks(first)).toEqual(['Next page 2']);
    expect(await listPage('/?page=1')).toBe(first);
    const second = await listPage('/?page=2');
    expect(rows(second).map((row) => row.start)).toEqual(mondays(50, 51));
    expect(pageLinks(second)).toEqual(['Previous page 1']);
  });

  it('links both ways from a middle page and shows every request once', async () => {
    addRequests(101);
    const pages = [await listPage('/?page=1'), await listPage('/?page=2'), await listPage('/?page=3')];
    expect(pages.flatMap((html) => rows(html).map((row) => row.start))).toEqual(mondays(0, 101));
    expect(pages.map(pageLinks)).toEqual([['Next page 2'], ['Previous page 1', 'Next page 3'], ['Previous page 2']]);
    expect(pages[1]).toContain('<nav aria-label="Pages">');
  });

  it('keeps id order for one start date across a page boundary', async () => {
    addRequests(49);
    const sameDay = { startDate: monday(49), endDate: monday(49) };
    store.addRequest({ personId: 2, ...sameDay });
    store.addRequest({ personId: 3, ...sameDay });
    expect(rows(await listPage('/'))[49]).toEqual({ name: store.getPerson(2)!.name, start: monday(49) });
    expect(rows(await listPage('/?page=2'))).toEqual([{ name: store.getPerson(3)!.name, start: monday(49) }]);
  });

  it.each([
    [0, '2', 1],
    [3, '2', 1],
    [51, '3', 2],
    [51, '9'.repeat(30), 2],
    [51, '9'.repeat(400), 2],
  ])('with %i requests, shows page %s as empty with a link back', async (count, value, lastPage) => {
    addRequests(count);
    const html = await listPage(`/?page=${value}`);
    expect(html).toContain('There are no requests on this page.');
    expect(html).not.toContain('No leave requests yet.');
    expect(html).not.toContain('<table');
    expect(pageLinks(html)).toEqual([`Back to the last page ${lastPage}`]);
  });
});

describe('favicon', () => {
  it('serves an SVG icon at /favicon.svg', async () => {
    const response = await request('/favicon.svg');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
    const svg = await response.text();
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" [\s\S]*<\/svg>\n$/);
    expect(svg).not.toMatch(/<script|<text|href|url\(/);
  });

  it('serves the icon without reading the database', async () => {
    const listPeople = vi.spyOn(store, 'listPeople');
    expect((await request('/favicon.svg', { headers: { cookie: 'act_as=2' } })).status).toBe(200);
    expect(listPeople).not.toHaveBeenCalled();
  });

  it('redirects /favicon.ico to the SVG icon', async () => {
    const listPeople = vi.spyOn(store, 'listPeople');
    const response = await request('/favicon.ico', { headers: { cookie: 'act_as=2' } });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/favicon.svg');
    expect(listPeople).not.toHaveBeenCalled();
  });

  it('ends at the icon when the /favicon.ico redirect is followed', async () => {
    const response = await fetch(`${base}/favicon.ico`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
  });

  it('links the icon in the head of every HTML page, error pages included', async () => {
    const responses = await Promise.all([
      request('/'),
      request('/?page=2'),
      request('/?personId=abc'),
      request('/?personId=999'),
      request('/calendar'),
      request('/calendar?month=abc'),
      request('/requests/new'),
      postForm('/requests', { startDate: '', endDate: '' }),
      request('/people/1'),
      request('/people/999'),
    ]);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 400, 404, 200, 400, 200, 400, 200, 404]);
    for (const response of responses) {
      const head = /<head>([\s\S]*?)<\/head>/.exec(await response.text())?.[1];
      expect(head).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    }
  });
});

describe('a stored request longer than the limit', () => {
  it('still shows everywhere', async () => {
    const dates = { startDate: '2027-01-01', endDate: '2027-06-30' };
    const { lastInsertRowid } = db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (2, ?, ?)')
      .run(dates.startDate, dates.endDate);
    const id = Number(lastInsertRowid);

    for (const path of ['/', '/people/2']) {
      const html = mainOf(await listPage(path));
      expect(html).toContain('datetime="2027-01-01"');
      expect(html).toContain('datetime="2027-06-30"');
    }
    expect(await listPage('/calendar?month=2027-05')).toContain('<li>Ben Okafor</li>');
    expect(await listPage('/export.csv')).toContain('"Ben Okafor",2027-01-01,2027-06-30,');
    expect(await (await request('/api/requests')).json()).toMatchObject([{ id, ...dates }]);
    const one = await request(`/api/requests/${id}`);
    expect(one.status).toBe(200);
    expect(await one.json()).toMatchObject({ id, ...dates });
  });
});
