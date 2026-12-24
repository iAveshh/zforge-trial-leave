import { afterEach, describe, expect, it } from 'vitest';
import { countLeaveDays, isIsoDate } from '../src/leave/days.js';

describe('countLeaveDays', () => {
  it.each([
    ['2027-01-04', '2027-01-08', 5],
    ['2027-01-08', '2027-01-11', 2],
    ['2027-01-09', '2027-01-10', 0],
    ['2027-01-06', '2027-01-06', 1],
  ])('counts Monday to Friday from %s to %s', (start, end, days) => {
    expect(countLeaveDays(start, end)).toBe(days);
  });

  it('crosses a year end', () => {
    expect(countLeaveDays('2027-12-30', '2028-01-04')).toBe(4);
  });

  it('does not count a holiday on a weekday', () => {
    expect(countLeaveDays('2027-01-25', '2027-01-29')).toBe(4);
  });

  it('is not changed by a holiday on a weekend', () => {
    const weekend = [
      { date: '2027-01-09', name: 'A Saturday' },
      { date: '2027-01-10', name: 'A Sunday' },
    ];
    expect(countLeaveDays('2027-01-08', '2027-01-11', weekend)).toBe(2);
  });

  describe('across a daylight-saving change', () => {
    const original = process.env.TZ;
    afterEach(() => {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    });

    it.each([
      ['Europe/London', '2028-03-24', '2028-03-27'],
      ['Europe/London', '2027-10-29', '2027-11-01'],
      ['America/New_York', '2027-03-12', '2027-03-15'],
      ['America/New_York', '2027-11-05', '2027-11-08'],
    ])('is not moved by %s, %s to %s', (zone, start, end) => {
      process.env.TZ = zone;
      expect(countLeaveDays(start, end)).toBe(2);
    });

    // UTC midnight is still Sunday evening in New York, so a local weekday would count 0.
    it('counts the UTC weekday west of UTC', () => {
      process.env.TZ = 'America/New_York';
      expect(countLeaveDays('2027-03-15', '2027-03-15')).toBe(1);
    });
  });
});

describe('isIsoDate', () => {
  it('accepts a real date', () => {
    expect(isIsoDate('2027-02-28')).toBe(true);
  });

  it.each(['2027-02-30', 'tomorrow', '2027-2-3', ''])('refuses %j', (value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});
