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
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
  server = createApp(store, () => {}, () => new Date('2026-12-31T23:30:00Z'));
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

/** The cells of each body row. */
const rowsIn = (html: string) =>
  [...(/<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1] ?? '').matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1]!.matchAll(/<td>([\s\S]*?)<\/td>/g)].map((cell) => cell[1]!),
  );

const link = (id: number, name: string) => `<a href="/people/${id}">${name}</a>`;

describe('report page', () => {
  it('shows the days of each type and the total for everyone, by id', async () => {
    store.addRequest({ personId: 1, startDate: '2027-01-25', endDate: '2027-01-31' });
    store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-01', type: 'sick', dayPart: 'morning' });
    store.addRequest({ personId: 2, startDate: '2026-12-28', endDate: '2027-01-05', type: 'other' });
    const declined = store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.answerRequest(declined.id, 'declined', 6);
    const cancelled = store.addRequest({ personId: 4, startDate: '2027-02-01', endDate: '2027-02-02' });
    store.cancelRequest(cancelled.id, 4);
    const approved = store.addRequest({ personId: 5, startDate: '2027-02-01', endDate: '2027-02-02', type: 'sick' });
    store.answerRequest(approved.id, 'approved', 6);

    const { status, type, html } = await get('/report?year=2027');
    expect(status).toBe(200);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('<h1>Leave report 2027</h1>');
    expect(html).toContain('Pending and approved requests are counted. Declined and cancelled requests are not.');
    expect(html).toContain('<tr><th>Name</th><th>holiday</th><th>sick</th><th>other</th><th>Total</th></tr>');
    expect(rowsIn(html)).toEqual([
      [link(1, 'Asha Verma'), '4', '0.5', '0', '4.5'],
      [link(2, 'Ben Okafor'), '0', '0', '2', '2'],
      [link(3, 'Carla Mendes'), '0', '0', '0', '0'],
      [link(4, 'Dmitri Sokolov'), '0', '0', '0', '0'],
      [link(5, 'Elin Haugen'), '0', '2', '0', '2'],
      [link(6, 'Farid Haddad'), '0', '0', '0', '0'],
    ]);
    expect(rowsIn((await get('/report?year=2026')).html)[1]).toEqual([link(2, 'Ben Okafor'), '0', '0', '4', '4']);
  });

  it('shows the current year in UTC without year', async () => {
    const zone = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati';
    try {
      const { status, html } = await get('/report');
      expect(status).toBe(200);
      expect(html).toContain('<h1>Leave report 2026</h1>');
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('is linked from the header of every page', async () => {
    for (const path of ['/', '/requests/new', '/calendar', '/people/1', '/report', '/report?year=bad']) {
      expect((await get(path)).html).toContain('<a href="/report">Report</a>');
    }
  });

  it('escapes names', async () => {
    db.prepare("INSERT INTO people (id, name, role) VALUES (7, ?, 'employee')").run('<img src=x>');
    const { html } = await get('/report?year=2027');
    expect(html).not.toContain('<img');
    expect(rowsIn(html)[6]?.[0]).toBe(link(7, '&lt;img src=x&gt;'));
  });

  it.each(['', '27', '20270', 'abcd', '2027-01'])('refuses year %j', async (value) => {
    const { status, type, html } = await get(`/report?year=${value}`);
    expect(status).toBe(400);
    expect(type).toBe('text/html; charset=utf-8');
    expect(html).toContain('Year must be four digits, for example 2027');
    expect(html).toContain('<a href="/report">Show the current year</a>');
  });

  it('does not repeat the refused value', async () => {
    expect((await get('/report?year=zzqq')).html).not.toContain('zzqq');
  });

  it('lets the first year decide', async () => {
    expect((await get('/report?year=2027&year=bad')).html).toContain('<h1>Leave report 2027</h1>');
    expect((await get('/report?year=bad&year=2027')).status).toBe(400);
  });

  it.each(['0000', '9999'])('serves the year %s', async (year) => {
    const { status, html } = await get(`/report?year=${year}`);
    expect(status).toBe(200);
    expect(rowsIn(html)).toHaveLength(6);
  });
});
