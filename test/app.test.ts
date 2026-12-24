import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { createApp } from '../src/web/app.js';
import { escapeHtml } from '../src/web/html.js';
import { migrations } from './helpers.js';

let db: DatabaseSync;
let store: LeaveStore;
let server: ReturnType<typeof createApp>;
let base: string;

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db);
  server = createApp(store);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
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

/** The date of the Monday that is `weeks` weeks after 2027-01-04. */
const monday = (weeks: number) => new Date(Date.UTC(2027, 0, 4 + 7 * weeks)).toISOString().slice(0, 10);

/** Adds one request on each of the first `count` Mondays, latest first, so that id order is not date order. */
function addRequests(count: number) {
  for (let i = count - 1; i >= 0; i--) store.addRequest({ personId: 1, startDate: monday(i), endDate: monday(i) });
}

const mondays = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => monday(from + i));

const rows = (html: string) =>
  [...html.matchAll(/<tr>\n<td>(.*?)<\/td>\n<td><span class="date">(.*?)<\/span>/g)].map((match) => ({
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
    for (const text of ['Ben Okafor', '2027-01-04', '2027-01-08', '<td>5</td>', 'pending']) {
      expect(html).toContain(text);
    }
  });

  it('shows a form with a label on every field', async () => {
    const response = await request('/requests/new');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('name="viewport"');
    for (const id of ['person', 'startDate', 'endDate']) {
      expect(html).toContain(`<label for="${id}">`);
      expect(html).toContain(`id="${id}"`);
    }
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
    expect(html).toContain('value="2027-01-08"');
    expect(html).toContain('value="2027-01-04"');
    expect(store.listRequests()).toEqual([]);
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

  it('remembers who to act as in a cookie', async () => {
    const response = await postForm('/act-as', { personId: '6' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toBe('act_as=6; Path=/; HttpOnly; SameSite=Lax');
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html).toContain('<option value="6" selected>');
  });

  it.each(['99', 'abc', '', '1.5'])('refuses to act as %j', async (personId) => {
    const response = await postForm('/act-as', { personId });
    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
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

describe('API', () => {
  it('lists people', async () => {
    const response = await request('/api/people');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(store.listPeople());
  });

  it('lists requests, all or for one person', async () => {
    const one = store.addRequest({ personId: 1, ...week });
    const two = store.addRequest({ personId: 2, ...week });
    expect(await (await request('/api/requests')).json()).toEqual([one, two]);
    expect(await (await request('/api/requests?personId=2')).json()).toEqual([two]);
  });

  it('lists more than 50 requests, all or for one person', async () => {
    for (let i = 0; i < 51; i++) store.addRequest({ personId: 1, ...week });
    for (const path of ['/api/requests', '/api/requests?personId=1']) {
      expect(await (await request(path)).json()).toHaveLength(51);
    }
  });

  it.each(['abc', '', '-1'])('refuses to list for personId %j', async (personId) => {
    const response = await request(`/api/requests?personId=${personId}`);
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty('error');
  });

  it('adds a request', async () => {
    const response = await postJson(JSON.stringify({ personId: 4, ...week }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(store.listRequests()[0]);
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
});

describe('the rest', () => {
  it('answers the health check', async () => {
    const response = await request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it.each([
    ['GET', '/nothing'],
    ['GET', '/requests'],
    ['GET', '//'],
    ['POST', '/'],
    ['DELETE', '/api/requests'],
  ])('answers 404 to %s %s', async (method, path) => {
    expect((await request(path, { method })).status).toBe(404);
  });

  it.each(['/requests', '/act-as', '/api/requests'])('answers 413 to a body over 16 KB on %s', async (path) => {
    const response = await request(path, { method: 'POST', body: 'x'.repeat(16 * 1024 + 1) });
    expect(response.status).toBe(413);
    expect(store.listRequests()).toEqual([]);
  });

  it('reads a body of exactly 16 KB', async () => {
    const json = JSON.stringify({ personId: 1, ...week });
    expect((await postJson(json.padEnd(16 * 1024))).status).toBe(201);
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
    expect(html).not.toContain('<table>');
    expect(pageLinks(html)).toEqual([`Back to the last page ${lastPage}`]);
  });
});
