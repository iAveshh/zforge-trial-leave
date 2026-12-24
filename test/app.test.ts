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
    for (const text of ['Ben Okafor', '>4 Jan 2027</time>', '>8 Jan 2027</time>', '<td>5</td>', 'pending']) {
      expect(html).toContain(text);
    }
  });

  /** The content of the dates cell (the second one) of every row of the list. */
  const dateCells = async () => {
    const html = await (await request('/')).text();
    return [...html.matchAll(/<tr>\n<td>.*<\/td>\n<td>(.*)<\/td>/g)].map((match) => match[1]!);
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
    expect(html).toContain('<input type="date" id="startDate" name="startDate" value="2027-01-08" required>');
    expect(html).toContain('<input type="date" id="endDate" name="endDate" value="2027-01-04" required>');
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

  // Request 1: Ben, later, 2 days. Request 2: Asha, earlier, 10 days.
  const addTwoToSort = () => {
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-15' });
  };
  const namesListed = (html: string) => [...html.matchAll(/<tr>\n<td>([^<]*)<\/td>/g)].map((match) => match[1]);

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
      `<tr>${cell('name', 'Name')}${cell('start', 'Dates')}${cell('days', 'Days')}<th>Status</th></tr>`,
    );
    expect(html.match(/aria-sort/g)).toHaveLength(1);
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
