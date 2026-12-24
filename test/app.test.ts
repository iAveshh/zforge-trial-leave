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

const filterOptions = (html: string) => /<select id="filter-person" name="personId">(.*?)<\/select>/s.exec(html)?.[1];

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

describe('the list filtered by person', () => {
  const addTwo = () => {
    store.addRequest({ personId: 1, ...week });
    store.addRequest({ personId: 2, ...week });
  };

  it('lists the requests of that person only', async () => {
    addTwo();
    const response = await request('/?personId=2');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<td>Ben Okafor</td>');
    expect(html).not.toContain('<td>Asha Verma</td>');
  });

  it.each(['/', '/?personId='])('lists everybody on %s', async (path) => {
    addTwo();
    const response = await request(path);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<td>Asha Verma</td>');
    expect(html).toContain('<td>Ben Okafor</td>');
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
    expect(html).toContain('<td>Ben Okafor</td>');
    expect(html).not.toContain('<td>Asha Verma</td>');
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
    expect(html).not.toContain('<table>');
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
