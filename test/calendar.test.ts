import { describe, expect, it } from 'vitest';
import { type CalendarRequest, toCalendar } from '../src/leave/calendar.js';

const request = (fields: Partial<CalendarRequest> = {}): CalendarRequest => ({
  id: 7,
  personName: 'Asha Verma',
  startDate: '2027-01-04',
  endDate: '2027-01-08',
  createdAt: '2026-12-24T09:05:06Z',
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

  it('gives a duration to an event ending on the last date there is', () => {
    const body = toCalendar([request({ startDate: '9999-12-27', endDate: '9999-12-31' })]);
    expect(body).toContain('\r\nDTSTART;VALUE=DATE:99991227\r\nDURATION:P5D\r\n');
    expect(body).not.toContain('DTEND');
  });
});
