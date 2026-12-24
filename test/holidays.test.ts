import { describe, expect, it } from 'vitest';
import { HOLIDAYS, holidayName, holidaysFrom } from '../src/leave/holidays.js';

describe('HOLIDAYS', () => {
  it('holds the fixed list, in date order', () => {
    expect(HOLIDAYS).toEqual([
      { date: '2027-01-01', name: "New Year's Day" },
      { date: '2027-01-26', name: 'Republic Day' },
      { date: '2027-03-26', name: 'Good Friday' },
      { date: '2027-12-24', name: 'Christmas holiday' },
    ]);
  });
});

describe('holidayName', () => {
  it('names a listed holiday and no other day', () => {
    expect(holidayName('2027-01-01')).toBe("New Year's Day");
    expect(holidayName('2027-01-26')).toBe('Republic Day');
    expect(holidayName('2027-01-25')).toBeUndefined();
    expect(holidayName('2027-01-27')).toBeUndefined();
  });

  it('reads the list it is given, a weekend date included', () => {
    const list = [{ date: '2027-01-02', name: 'Test holiday' }];
    expect(holidayName('2027-01-02', list)).toBe('Test holiday');
    expect(holidayName('2027-01-01', list)).toBeUndefined();
  });
});

describe('holidaysFrom', () => {
  it.each([
    ['2026-12-31', ['2027-01-01', '2027-01-26', '2027-03-26', '2027-12-24']],
    ['2027-01-26', ['2027-01-26', '2027-03-26', '2027-12-24']],
    ['2027-01-27', ['2027-03-26', '2027-12-24']],
    ['2027-12-25', []],
  ])('gives the holidays on or after %s', (date, dates) => {
    expect(holidaysFrom(date).map((holiday) => holiday.date)).toEqual(dates);
  });
});
