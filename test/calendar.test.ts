import { describe, expect, it } from 'vitest';
import {
  currentMonth,
  daysOfMonth,
  formatMonth,
  namesAway,
  nextMonth,
  parseMonth,
  previousMonth,
} from '../src/leave/calendar.js';
import type { DayPart } from '../src/leave/rules.js';

const month = (text: string) => parseMonth(text)!;

describe('months', () => {
  it('reads a real month', () => {
    expect(parseMonth('2027-01')).toEqual({ year: 2027, month: 1 });
    expect(parseMonth('0000-12')).toEqual({ year: 0, month: 12 });
  });

  it.each(['2027-13', '2027-00', '2027-1', 'january', '2027-01-01', '', ' 2027-01', '2027-01\n', '12027-01'])(
    'refuses %j',
    (text) => {
      expect(parseMonth(text)).toBeUndefined();
    },
  );

  it('prints a month with four year digits', () => {
    expect(formatMonth({ year: 99, month: 3 })).toBe('0099-03');
  });

  it('steps across a year end', () => {
    expect(nextMonth(month('2026-12'))).toEqual(month('2027-01'));
    expect(previousMonth(month('2027-01'))).toEqual(month('2026-12'));
  });

  it('stops at the ends of the range', () => {
    expect(previousMonth(month('0000-01'))).toBeUndefined();
    expect(nextMonth(month('9999-12'))).toBeUndefined();
  });

  it('takes the current month in UTC', () => {
    expect(currentMonth(new Date('2027-01-31T23:30:00Z'))).toEqual(month('2027-01'));
    expect(currentMonth(new Date('2027-02-01T00:30:00+01:00'))).toEqual(month('2027-01'));
  });

  it('lists the days of a month with their weekday', () => {
    const days = daysOfMonth(month('2027-01'));
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: '2027-01-01', day: 1, weekday: 5 });
    expect(days[30]).toEqual({ date: '2027-01-31', day: 31, weekday: 0 });
  });

  it.each([
    ['2027-02', 28],
    ['2028-02', 29],
    ['2100-02', 28],
    ['0000-02', 29],
    ['9999-12', 31],
  ])('counts the days of %s', (text, count) => {
    expect(daysOfMonth(month(text))).toHaveLength(count);
  });

  it('does not read a year below 100 as 19xx', () => {
    expect(daysOfMonth(month('0000-01'))[0]).toEqual({ date: '0000-01-01', day: 1, weekday: 6 });
  });
});

const leave = (
  personId: number,
  personName: string,
  startDate: string,
  endDate: string,
  dayPart: DayPart | null = null,
  status = 'approved',
) => ({ personId, personName, startDate, endDate, dayPart, status });

describe('who is away', () => {
  const away = (requests: ReturnType<typeof leave>[]) =>
    Object.fromEntries(
      daysOfMonth(month('2027-01'))
        .map((day) => [day.day, namesAway(day, requests)] as const)
        .filter(([, names]) => names.length > 0),
    );

  it('covers both ends and skips the weekend', () => {
    expect(away([leave(1, 'Asha', '2027-01-08', '2027-01-11')])).toEqual({ 8: ['Asha'], 11: ['Asha'] });
  });

  it('shows the covered days of requests that cross the month', () => {
    const requests = [leave(1, 'Asha', '2026-12-28', '2027-01-04'), leave(2, 'Ben', '2027-01-28', '2027-02-03')];
    expect(away(requests)).toEqual({ 1: ['Asha'], 4: ['Asha'], 28: ['Ben'], 29: ['Ben'] });
  });

  it('names a person once per day, in alphabetical order', () => {
    const requests = [
      leave(3, 'Zoe', '2027-01-04', '2027-01-04'),
      leave(2, 'émile', '2027-01-04', '2027-01-04'),
      leave(1, 'Asha', '2027-01-04', '2027-01-04'),
      leave(1, 'Asha', '2027-01-04', '2027-01-04'),
    ];
    expect(away(requests)).toEqual({ 4: ['Asha', 'émile', 'Zoe'] });
  });

  it('leaves out declined requests and keeps pending and approved ones', () => {
    const requests = [
      leave(1, 'Asha', '2027-01-04', '2027-01-04', null, 'declined'),
      leave(2, 'Ben', '2027-01-04', '2027-01-04', null, 'pending'),
      leave(3, 'Cleo', '2027-01-04', '2027-01-04', null, 'approved'),
    ];
    expect(away(requests)).toEqual({ 4: ['Ben', 'Cleo'] });
  });
});
