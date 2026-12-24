import { describe, expect, it } from 'vitest';
import { type CountedRequest, leaveReport, parseYear } from '../src/leave/report.js';

const people = [
  { id: 1, name: 'Asha Verma' },
  { id: 2, name: 'Ben Okafor' },
];

const request = (over: Partial<CountedRequest>): CountedRequest => ({
  personId: 1,
  type: 'holiday',
  startDate: '2027-02-01',
  endDate: '2027-02-01',
  dayPart: null,
  status: 'approved',
  ...over,
});

const zero = { holiday: 0, sick: 0, other: 0 };
const first = (year: string, requests: CountedRequest[]) => leaveReport(year, people, requests)[0]!;

describe('leaveReport', () => {
  it('lists every person in the given order, with zeros', () => {
    expect(leaveReport('2027', people, [])).toEqual([
      { person: people[0], days: zero, total: 0 },
      { person: people[1], days: zero, total: 0 },
    ]);
  });

  it('adds up each type and the total for each person', () => {
    const rows = leaveReport('2027', people, [
      request({}),
      request({ startDate: '2027-02-02', endDate: '2027-02-03', type: 'sick' }),
      request({ startDate: '2027-02-04', endDate: '2027-02-04', type: 'other' }),
      request({ startDate: '2027-02-08', endDate: '2027-02-09' }),
      request({ personId: 2, type: 'sick' }),
    ]);
    expect(rows.map((row) => [row.days, row.total])).toEqual([
      [{ holiday: 3, sick: 2, other: 1 }, 6],
      [{ holiday: 0, sick: 1, other: 0 }, 1],
    ]);
  });

  it.each([
    ['pending', 1],
    ['approved', 1],
    ['declined', 0],
    ['cancelled', 0],
    ['something else', 0],
  ])('counts a %s request as %d', (status, total) => {
    expect(first('2027', [request({ status })]).total).toBe(total);
  });

  it('leaves out weekends and listed holidays', () => {
    // Monday 25 to Sunday 31 January, with Republic Day on the 26th.
    expect(first('2027', [request({ startDate: '2027-01-25', endDate: '2027-01-31' })]).total).toBe(4);
  });

  it('splits a request across New Year', () => {
    // Monday 28 December to Tuesday 5 January; 1 January is a holiday.
    const requests = [request({ startDate: '2026-12-28', endDate: '2027-01-05' })];
    expect(first('2026', requests).total).toBe(4);
    expect(first('2027', requests).total).toBe(2);
    expect(first('2028', requests).total).toBe(0);
  });

  it('counts half a day as 0.5 in the year of its date only', () => {
    const half = [request({ dayPart: 'morning', type: 'sick' })];
    expect(first('2027', half)).toMatchObject({ days: { holiday: 0, sick: 0.5, other: 0 }, total: 0.5 });
    expect(first('2026', half).total).toBe(0);
    expect(first('2028', half).total).toBe(0);
  });

  it('still counts a stored half day whose date is a listed holiday', () => {
    const half = request({ startDate: '2027-01-26', endDate: '2027-01-26', dayPart: 'afternoon' });
    expect(first('2027', [half]).total).toBe(0.5);
  });
});

describe('parseYear', () => {
  it.each(['0000', '2027', '9999'])('takes %j', (text) => {
    expect(parseYear(text)).toBe(text);
  });

  it.each(['', '27', '20270', 'abcd', '2027-01', ' 2027', '-027'])('refuses %j', (text) => {
    expect(parseYear(text)).toBeUndefined();
  });
});
