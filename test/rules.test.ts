import { describe, expect, it } from 'vitest';
import { checkRequest, ValidationError } from '../src/leave/rules.js';

const good = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };
const today = new Date('2027-01-04T12:00:00Z');

describe('checkRequest', () => {
  it('returns the three fields and nothing else', () => {
    expect(checkRequest({ ...good, extra: 'x' }, today)).toEqual(good);
  });

  it('accepts 366 calendar days', () => {
    expect(() => checkRequest({ ...good, startDate: '2028-01-01', endDate: '2028-12-31' }, today)).not.toThrow();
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
    expect(() => checkRequest(input, today)).toThrow(ValidationError);
  });

  const limitMessage = 'Start date must be no later than 2029-01-03 (730 days after today)';
  const lastStart = { ...good, startDate: '2029-01-03', endDate: '2029-01-03' };
  const tooLate = { ...good, startDate: '2029-01-04', endDate: '2029-01-04' };

  it.each(['2027-01-04T00:00:00Z', '2027-01-04T23:59:59Z'])(
    'accepts a start 730 days ahead and refuses 731 at %s',
    (time) => {
      const now = new Date(time);
      expect(checkRequest(lastStart, now)).toEqual(lastStart);
      expect(() => checkRequest(tooLate, now)).toThrow(ValidationError);
      expect(() => checkRequest(tooLate, now)).toThrow(limitMessage);
    },
  );

  it('reports a mistyped start year as too late, not as an end before the start', () => {
    expect(() => checkRequest({ ...good, startDate: '2207-01-04' }, today)).toThrow(limitMessage);
  });

  it('limits the start date only', () => {
    expect(() => checkRequest({ ...lastStart, endDate: '2029-01-05' }, today)).not.toThrow();
  });

  it('refuses a period of only weekend days and holidays', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-01-03' }, today)).toThrow(
      'The period has no working day',
    );
  });
});
