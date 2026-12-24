import { describe, expect, it } from 'vitest';
import { checkRequest, ValidationError } from '../src/leave/rules.js';

const good = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };

describe('checkRequest', () => {
  it('returns the four fields and nothing else', () => {
    expect(checkRequest({ ...good, note: 'Moving house', extra: 'x' })).toEqual({ ...good, note: 'Moving house' });
  });

  it.each([
    ['absent', undefined, null],
    ['null', null, null],
    ['empty', '', null],
    ['only white space', '  \t\n ', null],
    ['surrounded by white space', '  Moving house \n', 'Moving house'],
    ['200 characters', 'a'.repeat(200), 'a'.repeat(200)],
    ['200 emoji', '😀'.repeat(200), '😀'.repeat(200)],
    ['200 characters after trimming', ` ${'a'.repeat(200)} `, 'a'.repeat(200)],
  ])('takes a note that is %s', (_name, note, stored) => {
    expect(checkRequest({ ...good, note }).note).toBe(stored);
  });

  it.each([
    ['a number', 7, 'Note must be text'],
    ['a boolean', false, 'Note must be text'],
    ['an array', ['a'], 'Note must be text'],
    ['an object', {}, 'Note must be text'],
    ['201 characters', 'a'.repeat(201), 'Note can be at most 200 characters'],
    ['201 emoji', '😀'.repeat(201), 'Note can be at most 200 characters'],
    ['two lines', 'a\nb', 'Note must be a single line without control characters'],
    ['a tab inside', 'a\tb', 'Note must be a single line without control characters'],
    ['a NUL', 'a\u0000b', 'Note must be a single line without control characters'],
    ['a C1 control character', 'a\u0085b', 'Note must be a single line without control characters'],
  ])('refuses a note that is %s', (_name, note, message) => {
    expect(() => checkRequest({ ...good, note })).toThrow(new ValidationError(message));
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
