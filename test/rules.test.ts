import { describe, expect, it } from 'vitest';
import { checkPeriod, checkRequest, ValidationError } from '../src/leave/rules.js';

const good = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };
const today = new Date('2027-01-04T12:00:00Z');

describe('checkRequest', () => {
  it.each(['holiday', 'sick', 'other'])('accepts the type %s', (type) => {
    expect(checkRequest({ ...good, type }, today)).toEqual({ ...good, type, dayPart: null, note: null });
  });

  it.each([null, '', 'Sick', ' sick', 'sick ', 'vacation', 7, ['sick']])('refuses the type %j', (type) => {
    expect(() => checkRequest({ ...good, type }, today)).toThrow(new ValidationError('Type must be holiday, sick or other'));
  });

  it.each([
    [{ endDate: '2027-02-30' }, 'End date must be a real date as YYYY-MM-DD'],
    [{ startDate: '2027-01-09', endDate: '2027-01-10' }, 'The period has no working day'],
  ])('reports the dates %j before a bad type', (dates, message) => {
    expect(() => checkRequest({ ...good, ...dates, type: 'x' }, today)).toThrow(message);
  });

  it('returns the known fields and nothing else', () => {
    expect(checkRequest({ ...good, note: 'Moving house', extra: 'x' }, today)).toEqual({ ...good, type: 'holiday', dayPart: null, note: 'Moving house' });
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
    expect(checkRequest({ ...good, note }, today).note).toBe(stored);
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
    expect(() => checkRequest({ ...good, note }, today)).toThrow(new ValidationError(message));
  });

  const oneDay = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-04' };

  it.each(['morning', 'afternoon', null])('accepts the part of the day %j on one day', (dayPart) => {
    expect(checkRequest({ ...oneDay, dayPart }, today)).toEqual({ ...oneDay, type: 'holiday', dayPart, note: null });
  });

  it.each(['evening', '', 'Morning', 1, false])('refuses the part of the day %j', (dayPart) => {
    expect(() => checkRequest({ ...oneDay, dayPart }, today)).toThrow('Part of the day must be morning or afternoon');
  });

  it.each([
    ['two working days', '2027-01-04', '2027-01-05'],
    ['Saturday to Sunday', '2027-01-09', '2027-01-10'],
    ['over 90 calendar days', '2027-01-01', '2027-04-01'],
  ])('refuses half a day over %s', (_name, startDate, endDate) => {
    expect(() => checkRequest({ personId: 1, startDate, endDate, dayPart: 'morning' }, today)).toThrow(
      'Half a day needs the same first and last day',
    );
  });

  it.each(['2027-01-09', '2027-01-10'])('refuses half a day on the weekend day %s', (day) => {
    expect(() => checkRequest({ personId: 1, startDate: day, endDate: day, dayPart: 'morning' }, today)).toThrow(
      'The period has no working day',
    );
  });

  it('reports the date order before the part of the day', () => {
    expect(() => checkRequest({ ...oneDay, endDate: '2027-01-01', dayPart: 'evening' }, today)).toThrow(
      'End date must not be before the start date',
    );
  });

  it('accepts 90 calendar days', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-03-31' }, today)).not.toThrow();
  });

  it('refuses 91 calendar days and names the limit', () => {
    expect(() => checkRequest({ ...good, startDate: '2027-01-01', endDate: '2027-04-01' }, today)).toThrow(
      new ValidationError('A request can cover at most 90 calendar days'),
    );
  });

  it.each([
    ['end before start', { ...good, endDate: '2027-01-01' }],
    ['no leave days', { ...good, startDate: '2027-01-09', endDate: '2027-01-10' }],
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
      expect(checkRequest(lastStart, now)).toEqual({ ...lastStart, type: 'holiday', dayPart: null, note: null });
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

  const earlyMessage = 'Start date must be no earlier than 2026-12-28 (7 days before today)';

  it.each([
    ['7 days ago', '2026-12-28'],
    ['yesterday', '2027-01-03'],
    ['today', '2027-01-04'],
  ])('accepts a start %s', (_name, startDate) => {
    expect(() => checkRequest({ ...good, startDate }, today)).not.toThrow();
  });

  it('refuses a start 8 days ago, also when the leave ends after today', () => {
    expect(() => checkRequest({ ...good, startDate: '2026-12-27' }, today)).toThrow(new ValidationError(earlyMessage));
  });

  it('counts the 7 days from the UTC date, for half a day too', () => {
    const half = { personId: 1, startDate: '2026-12-28', endDate: '2026-12-28', dayPart: 'morning' };
    expect(() => checkRequest(half, new Date('2027-01-04T23:59:59Z'))).not.toThrow();
    expect(() => checkRequest(half, new Date('2027-01-05T00:00:00Z'))).toThrow(
      'Start date must be no earlier than 2026-12-29 (7 days before today)',
    );
  });

  it('reports an early start before an end that is before the start', () => {
    expect(() => checkRequest({ ...good, startDate: '2026-12-27', endDate: '2026-12-20' }, today)).toThrow(earlyMessage);
  });
});

describe('checkPeriod', () => {
  it.each([
    [undefined, undefined],
    ['2027-02-08', undefined],
    [undefined, '2027-02-12'],
    ['2027-02-08', '2027-02-08'],
    ['2020-01-01', '2030-12-31'],
  ])('accepts from %j to %j', (from, to) => {
    expect(checkPeriod(from, to)).toEqual({ from, to });
  });

  it.each([
    ['', undefined, 'from must be a real date as YYYY-MM-DD'],
    ['8/2/2027', undefined, 'from must be a real date as YYYY-MM-DD'],
    ['2027-02-30', undefined, 'from must be a real date as YYYY-MM-DD'],
    [undefined, '', 'to must be a real date as YYYY-MM-DD'],
    [undefined, '2027-2-8', 'to must be a real date as YYYY-MM-DD'],
    ['2027-02-01', '2027-02-30', 'to must be a real date as YYYY-MM-DD'],
    ['2027-02-12', '2027-02-11', 'to must not be before from'],
  ])('refuses from %j to %j', (from, to, message) => {
    expect(() => checkPeriod(from, to)).toThrow(ValidationError);
    expect(() => checkPeriod(from, to)).toThrow(message);
  });
});
