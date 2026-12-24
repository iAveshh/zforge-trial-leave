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
    for (const id of ['person', 'startDate', 'endDate', 'note']) {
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

  const datesCell = '<td><span class="date">2027-01-04</span> to <span class="date">2027-01-08</span>';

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
