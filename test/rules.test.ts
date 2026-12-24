import { describe, expect, it } from 'vitest';
import { checkRequest, ValidationError } from '../src/leave/rules.js';

const good = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };

describe('checkRequest', () => {
  it('returns the three fields and nothing else', () => {
    expect(checkRequest({ ...good, extra: 'x' })).toEqual(good);
  });

  it('accepts 366 calendar days', () => {
    expect(() => checkRequest({ ...good, startDate: '2028-01-01', endDate: '2028-12-31' })).not.toThrow();
  });

  it.each([
    ['end before start', { ...good, endDate: '2027-01-01' }],
    ['no leave days', { ...good, startDate: '2027-01-09', endDate: '2027-01-10' }],
    ['over 366 calendar days', { ...good, startDate: '2028-01-01', endDate: '2029-01-01' }],
    ['a date that does not exist', { ...good, startDate: '2027-02-30' }],
    ['a date that is not text', { ...good, endDate: 20270108 }],
    ['a zero id', { ...good, personId: 0 }],
    ['a negative id', { ...good, personId: -1 }],
    ['a fractional id', { ...good, personId: 1.5 }],
    ['a text id', { ...good, personId: '1' }],
    ['no id', { startDate: good.startDate, endDate: good.endDate }],
    ['no start date', { personId: 1, endDate: good.endDate }],
    ['no end date', { personId: 1, startDate: good.startDate }],
    ['null', null],
    ['text', 'leave please'],
    ['an array', []],
  ])('refuses %s', (_name, input) => {
    expect(() => checkRequest(input)).toThrow(ValidationError);
  });

  it('refuses a period of only weekend days and holidays', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-01-03' })).toThrow(
      'The period has no working day',
    );
  });
});
