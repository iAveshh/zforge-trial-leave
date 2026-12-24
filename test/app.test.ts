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
    for (const id of ['person', 'startDate', 'endDate', 'type']) {
      expect(html).toContain(`<label for="${id}">`);
      expect(html).toContain(`id="${id}"`);
    }
  });

  it('shows the type of each request in a column that fits a narrow screen', async () => {
    store.addRequest({ personId: 2, ...week, type: 'sick' });
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Name</th><th>Type</th><th>Dates</th>');
    expect(html).toContain('<td>Ben Okafor</td>\n<td>sick</td>');
    expect(html).toContain('@media (max-width: 30rem) { table { font-size: 0.875rem; } }');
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
