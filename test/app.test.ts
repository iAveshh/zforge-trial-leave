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
    for (const id of ['person', 'startDate', 'endDate', 'dayPart']) {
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
    expect(html).toContain(`<td><span class="date">2027-01-04</span>, ${dayPart}</td>`);
    expect(html).toContain('<td>0.5</td>');
  });

  it('lists whole days from the first to the last date', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain('<td><span class="date">2027-01-04</span> to <span class="date">2027-01-08</span></td>');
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

  const oneDay = { personId: 4, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon'])('adds half a day in the %s', async (dayPart) => {
    const response = await postJson(JSON.stringify({ ...oneDay, dayPart }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ dayPart, days: 0.5 });
    expect(store.listRequests()).toMatchObject([{ dayPart, days: 0.5 }]);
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
