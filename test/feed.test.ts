import { describe, expect, it } from 'vitest';
import { type CalendarRequest, toCalendar } from '../src/leave/feed.js';

const request = (fields: Partial<CalendarRequest> = {}): CalendarRequest => ({
  id: 7,
  personName: 'Asha Verma',
  startDate: '2027-01-04',
  endDate: '2027-01-08',
  createdAt: '2026-12-24T09:05:06Z',
  dayPart: null,
  ...fields,
});

describe('toCalendar', () => {
  it('writes one all-day event inside the calendar, every line ending with CRLF', () => {
    expect(toCalendar([request()])).toBe(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Leave planner//Leave planner//EN',
        'BEGIN:VEVENT',
        'UID:leave-7@leave-planner',
        'DTSTAMP:20261224T090506Z',
        'DTSTART;VALUE=DATE:20270104',
        'DTEND;VALUE=DATE:20270109',
        'SUMMARY:Asha Verma',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    );
  });

  it('keeps one event per request, in the order of the list', () => {
    const body = toCalendar([request({ id: 2 }), request({ id: 1 })]);
    expect(body.match(/^UID:.*(?=\r$)/gm)).toEqual(['UID:leave-2@leave-planner', 'UID:leave-1@leave-planner']);
    expect(body.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(2);
  });

  it('writes a calendar without events for no requests', () => {
    expect(toCalendar([])).toBe(
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Leave planner//Leave planner//EN\r\nEND:VCALENDAR\r\n',
    );
  });

  it.each([
    ['a month end', '2027-01-31', '20270201'],
    ['a year end', '2027-12-31', '20280101'],
    ['the day before 29 February', '2028-02-28', '20280229'],
    ['29 February', '2028-02-29', '20280301'],
  ])('ends the day after the last day across %s', (_name, endDate, expected) => {
    const body = toCalendar([request({ startDate: endDate, endDate })]);
    expect(body).toContain(`\r\nDTEND;VALUE=DATE:${expected}\r\n`);
  });

  it.each(['morning', 'afternoon'] as const)('adds the %s to the title of an all-day event for half a day', (dayPart) => {
    const body = toCalendar([request({ endDate: '2027-01-04', dayPart })]);
    expect(body).toContain('\r\nDTSTART;VALUE=DATE:20270104\r\nDTEND;VALUE=DATE:20270105\r\n');
    expect(body).toContain(`\r\nSUMMARY:Asha Verma\\, ${dayPart}\r\n`);
  });

  it('gives a duration to an event ending on the last date there is', () => {
    const body = toCalendar([request({ startDate: '9999-12-27', endDate: '9999-12-31' })]);
    expect(body).toContain('\r\nDTSTART;VALUE=DATE:99991227\r\nDURATION:P5D\r\n');
    expect(body).not.toContain('DTEND');
  });

  it('escapes backslashes, semicolons, commas and every kind of line break in a name', () => {
    const body = toCalendar([request({ personName: 'a\\b;c,d\r\ne\rf\ng' })]);
    expect(body).toContain('\r\nSUMMARY:a\\\\b\\;c\\,d\\ne\\nf\\ng\r\n');
  });

  it('removes other control characters but keeps tabs', () => {
    const body = toCalendar([request({ personName: 'a\u0000b\u0007c\td\u000be\u001ff\u007fg' })]);
    expect(body).toContain('\r\nSUMMARY:abc\tdefg\r\n');
  });

  it('does not let a name add a property or an event', () => {
    const body = toCalendar([request({ personName: 'Eve\r\nEND:VEVENT\r\nBEGIN:VEVENT' })]);
    expect(body).toContain('\r\nSUMMARY:Eve\\nEND:VEVENT\\nBEGIN:VEVENT\r\n');
    expect(body.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(1);
    expect(body.match(/^END:VEVENT\r$/gm)).toHaveLength(1);
  });

  it('leaves a line of 75 octets whole', () => {
    const body = toCalendar([request({ personName: 'x'.repeat(67) })]);
    expect(body).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n`);
  });

  it('folds a longer line into lines of at most 75 octets, the space included', () => {
    const body = toCalendar([request({ personName: 'x'.repeat(200) })]);
    expect(body).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n ${'x'.repeat(74)}\r\n ${'x'.repeat(59)}\r\n`);
  });

  it.each(['é', '€', '🌴'])('never splits the character %s', (character) => {
    for (const prefix of ['', 'a', 'ab', 'abc']) {
      const name = prefix + character.repeat(80);
      const body = toCalendar([request({ personName: name })]);
      for (const line of body.split('\r\n')) {
        expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
        // Half of a surrogate pair does not survive the round trip through UTF-8.
        expect(Buffer.from(line).toString()).toBe(line);
      }
      expect(body.replace(/\r\n /g, '')).toContain(`\r\nSUMMARY:${name}\r\n`);
    }
  });
});
