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
});

describe('person page', () => {
  const add = (personId: number, startDate: string, endDate = startDate) =>
    store.addRequest({ personId, startDate, endDate });
  const dates = (html: string) =>
    [...html.matchAll(/<span class="date">([^<]*)<\/span> to <span class="date">([^<]*)<\/span>/g)].map(
      (match) => `${match[1]} ${match[2]}`,
    );

  it("shows the name, the role and only that person's requests, newest start date first", async () => {
    add(2, '2027-02-01');
    add(2, '2027-01-04', '2027-01-08');
    add(3, '2027-04-05');
    add(2, '2027-02-01', '2027-02-03');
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
      '2027-02-01 2027-02-03',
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
    expect(html).not.toContain('<table>');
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
    add(2, '2027-02-01', '2027-02-03');
    await request('/people/2');
    const oldestFirst = ['2027-01-04 2027-01-04', '2027-02-01 2027-02-01', '2027-02-01 2027-02-03'];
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
    ['POST', '/people/1'],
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
