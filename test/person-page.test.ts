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
let clock: Date;
let readings: number;

beforeEach(async () => {
  db = openDatabase(':memory:', migrations).db;
  store = new LeaveStore(db, () => new Date('2027-01-04T12:00:00Z'));
  clock = new Date('2027-06-15T12:00:00Z');
  readings = 0;
  server = createApp(
    store,
    () => {},
    () => {
      readings += 1;
      return clock;
    },
  );
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

const get = async (path: string) => (await fetch(base + path)).text();

/** The items of the list of figures. */
const figuresIn = (html: string) =>
  [...(/<ul class="balance">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map(
    (item) => item[1]!,
  );

const figures = async () => figuresIn(await get('/people/2'));

const expected = (asked: number, left: number, year = '2027') => [
  'Allowance: 25',
  `Holiday asked for in ${year}: ${asked}`,
  `Days left: ${left}`,
];

const add = (startDate: string, endDate = startDate, more: { type?: string; dayPart?: string } = {}) =>
  store.addRequest({ personId: 2, startDate, endDate, ...more });

describe('days left on the person page', () => {
  it('shows the whole allowance as left without requests, between the role and the list', async () => {
    const html = await get('/people/2');
    expect(figuresIn(html)).toEqual(expected(0, 25));
    expect(html.indexOf('<p>Role: employee</p>')).toBeLessThan(html.indexOf('<ul class="balance">'));
    expect(html.indexOf('<ul class="balance">')).toBeLessThan(html.indexOf('No leave requests yet.'));
  });

  it('says what counts', async () => {
    expect(await get('/people/2')).toContain(
      '<p>Only holiday counts against the allowance. Sick and other leave do not. Pending and approved requests count, only with their days in 2027.</p>',
    );
  });

  it('counts pending and approved holiday', async () => {
    add('2027-02-01', '2027-02-02');
    const approved = add('2027-02-08', '2027-02-10');
    store.answerRequest(approved.id, 'approved', 6);
    expect(await figures()).toEqual(expected(5, 20));
  });

  it('counts neither sick nor other leave', async () => {
    add('2027-02-01', '2027-02-02', { type: 'sick' });
    add('2027-02-08', '2027-02-09', { type: 'other' });
    expect(await figures()).toEqual(expected(0, 25));
  });

  it('counts neither declined nor cancelled requests', async () => {
    const declined = add('2027-02-01', '2027-02-02');
    store.answerRequest(declined.id, 'declined', 6);
    const cancelled = add('2027-02-08', '2027-02-09');
    store.cancelRequest(cancelled.id, 2);
    expect(await figures()).toEqual(expected(0, 25));
  });

  it('counts only the person shown', async () => {
    store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-02' });
    expect(await figures()).toEqual(expected(0, 25));
  });

  it('counts only the days of this year of a request that starts in the previous one', async () => {
    // 1 January is a holiday, so 4 and 5 January are left.
    add('2026-12-28', '2027-01-05');
    expect(await figures()).toEqual(expected(2, 23));
  });

  it('counts only the days of this year of a request that ends in the next one', async () => {
    add('2027-12-28', '2028-01-05');
    expect(await figures()).toEqual(expected(4, 21));
  });

  it('leaves out a request with no day in this year', async () => {
    add('2028-02-07', '2028-02-08');
    expect(await figures()).toEqual(expected(0, 25));
  });

  it('counts half a day as 0.5', async () => {
    add('2027-02-01', '2027-02-01', { dayPart: 'morning' });
    expect(await figures()).toEqual(expected(0.5, 24.5));
  });

  it("takes the year of the app's clock in UTC", async () => {
    add('2026-12-28', '2027-01-05');
    const zone = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati';
    try {
      clock = new Date('2026-12-31T23:59:59Z');
      expect(await figures()).toEqual(expected(4, 21, '2026'));
      process.env.TZ = 'Pacific/Pago_Pago';
      clock = new Date('2027-01-01T00:00:00Z');
      expect(await figures()).toEqual(expected(2, 23, '2027'));
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('reads the clock once per page', async () => {
    await get('/people/2');
    expect(readings).toBe(1);
  });

  const allow = (days: number) => db.prepare('UPDATE people SET allowance_days = ? WHERE id = 2').run(days);

  it('marks days left below zero in words and in style', async () => {
    allow(1);
    add('2027-02-01', '2027-02-03');
    const html = await get('/people/2');
    expect(figuresIn(html)[2]).toBe('Days left: <span class="over">-2 (over the allowance)</span>');
    expect(html).toContain('.over { color: #8a1c13; font-weight: 600; }');
  });

  it('marks half a day over', async () => {
    allow(0);
    add('2027-02-01', '2027-02-01', { dayPart: 'afternoon' });
    expect((await figures())[2]).toBe('Days left: <span class="over">-0.5 (over the allowance)</span>');
  });

  it('does not mark exactly zero', async () => {
    allow(2);
    add('2027-02-01', '2027-02-02');
    expect((await figures())[2]).toBe('Days left: 0');
  });
});
