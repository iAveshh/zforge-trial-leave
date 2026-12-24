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

  it.each(['/requests', '/act-as', '/api/requests', '/api/requests/1/decision', '/requests/1/decision'])('answers 413 to a body over 16 KB on %s', async (path) => {
    const response = await request(path, { method: 'POST', body: 'x'.repeat(16 * 1024 + 1) });
    expect(response.status).toBe(413);
    expect(store.listRequests()).toEqual([]);
  });

  it('reads a body of exactly 16 KB', async () => {
    const json = JSON.stringify({ personId: 1, ...week });
    expect((await postJson(json.padEnd(16 * 1024))).status).toBe(201);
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
    expect(await (await request('/')).text()).toContain(`<td>${decision}`);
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

  it('shows an employee no button', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await list(1);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td>pending</td>');
  });

  it('shows no button for an answered request', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    store.answerRequest(id, 'approved', 6);
    const html = await list(6);
    expect(html).not.toContain('name="decision"');
    expect(html).toContain('<td>approved</td>');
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

describe('escapeHtml', () => {
  it('escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});
