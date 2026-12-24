// The leave as iCalendar (RFC 5545) text. Dates are read and counted in UTC only.

import { DAY_MS } from './days.js';
import type { DayPart } from './rules.js';

/** Its next day does not fit in a four-digit year. */
const LAST_DATE = '9999-12-31';

export interface CalendarRequest {
  id: number;
  personName: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  dayPart: DayPart | null;
}

/** An ISO date or time without its separators, as iCalendar writes it. */
const compact = (iso: string) => iso.replace(/[-:]/g, '');

/** An all-day event ends before its DTEND, so that is the day after the last day of leave. */
function eventEnd(start: string, end: string): string {
  if (end === LAST_DATE) return `DURATION:P${(Date.parse(end) - Date.parse(start)) / DAY_MS + 1}D`;
  return `DTEND;VALUE=DATE:${compact(new Date(Date.parse(end) + DAY_MS).toISOString().slice(0, 10))}`;
}

/** A text value: backslash first so it is not escaped twice; control characters other than tab may not appear. */
function escapeText(text: string): string {
  return text
    .replace(/[\\;,]/g, '\\$&')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
}

function toEvent(request: CalendarRequest): string[] {
  // Half a day is still an all-day event; the title says which half, as the calendar page does.
  const title = request.dayPart === null ? request.personName : `${request.personName}, ${request.dayPart}`;
  return [
    'BEGIN:VEVENT',
    `UID:leave-${request.id}@leave-planner`,
    `DTSTAMP:${compact(request.createdAt)}`,
    `DTSTART;VALUE=DATE:${compact(request.startDate)}`,
    eventEnd(request.startDate, request.endDate),
    `SUMMARY:${escapeText(title)}`,
    'END:VEVENT',
  ];
}

const MAX_LINE_OCTETS = 75;

/** Splits a long line between characters; each further line starts with a space, which counts. */
function fold(line: string): string {
  let folded = '';
  let octets = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (octets + size > MAX_LINE_OCTETS) {
      folded += '\r\n ';
      octets = 1;
    }
    folded += character;
    octets += size;
  }
  return folded;
}

export function toCalendar(requests: CalendarRequest[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Leave planner//Leave planner//EN',
    ...requests.flatMap(toEvent),
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${fold(line)}\r\n`).join('');
}
