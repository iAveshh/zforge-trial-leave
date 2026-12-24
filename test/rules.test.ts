import { describe, expect, it } from 'vitest';
import { checkRequest, ValidationError } from '../src/leave/rules.js';

const good = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };

describe('checkRequest', () => {
  it('returns the four fields and nothing else', () => {
    expect(checkRequest({ ...good, extra: 'x' })).toEqual({ ...good, dayPart: null });
  });

  const oneDay = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon', null])('accepts the part of the day %j on one day', (dayPart) => {
    expect(checkRequest({ ...oneDay, dayPart })).toEqual({ ...oneDay, dayPart });
  });

  it.each(['evening', '', 'Morning', 1, false])('refuses the part of the day %j', (dayPart) => {
    expect(() => checkRequest({ ...oneDay, dayPart })).toThrow('Part of the day must be morning or afternoon');
  });

  it.each([
    ['two working days', '2027-01-04', '2027-01-05'],
    ['Saturday to Sunday', '2027-01-09', '2027-01-10'],
    ['over 366 calendar days', '2028-01-01', '2029-01-01'],
  ])('refuses half a day over %s', (_name, startDate, endDate) => {
    expect(() => checkRequest({ personId: 1, startDate, endDate, dayPart: 'morning' })).toThrow(
      'Half a day needs the same first and last day',
    );
  });

  it.each(['2027-01-09', '2027-01-10'])('refuses half a day on the weekend day %s', (day) => {
    expect(() => checkRequest({ personId: 1, startDate: day, endDate: day, dayPart: 'morning' })).toThrow(
      'The period has no working day',
    );
  });

  it('reports the date order before the part of the day', () => {
    expect(() => checkRequest({ ...oneDay, endDate: '2027-01-01', dayPart: 'evening' })).toThrow(
      'End date must not be before the start date',
    );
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
});
