import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate } from '../src/web/dates.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('formatDate', () => {
  it.each([
    ['2027-01-04', '4 Jan 2027'],
    ['2027-02-28', '28 Feb 2027'],
    ['2027-03-01', '1 Mar 2027'],
    ['2027-04-10', '10 Apr 2027'],
    ['2027-05-05', '5 May 2027'],
    ['2027-06-30', '30 Jun 2027'],
    ['2027-07-01', '1 Jul 2027'],
    ['2027-08-09', '9 Aug 2027'],
    ['2027-09-15', '15 Sep 2027'],
    ['2027-10-20', '20 Oct 2027'],
    ['2027-11-11', '11 Nov 2027'],
    ['2027-12-31', '31 Dec 2027'],
    ['2028-02-29', '29 Feb 2028'],
    ['0099-01-01', '1 Jan 0099'],
  ])('writes %s as %s', (value, text) => {
    expect(formatDate(value)).toBe(text);
  });

  it.each([
    ['America/New_York', 300],
    ['Pacific/Auckland', -780],
  ])('gives the stored day in %s', (zone, offset) => {
    vi.stubEnv('TZ', zone);
    // Proves the zone is in effect, so the check below means something.
    expect(new Date('2027-01-04T00:00:00Z').getTimezoneOffset()).toBe(offset);
    expect(formatDate('2027-01-04')).toBe('4 Jan 2027');
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027');
    expect(formatDate('2027-12-31')).toBe('31 Dec 2027');
  });

  it.each(['', 'soon', '2027-02-30', '2027-13-01', '2027-1-4', '2027-01-04T00:00:00Z', '<b>soon</b>'])(
    'returns %j unchanged',
    (value) => {
      expect(formatDate(value)).toBe(value);
    },
  );
});
