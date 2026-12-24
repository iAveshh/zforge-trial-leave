// The leave as iCalendar (RFC 5545) text. Dates are read and counted in UTC only.

const DAY_MS = 24 * 60 * 60 * 1000;
/** Its next day does not fit in a four-digit year. */
const LAST_DATE = '9999-12-31';

export interface CalendarRequest {
  id: number;
  personName: string;
  startDate: string;
  endDate: string;
  createdAt: string;
}

/** An ISO date or time without its separators, as iCalendar writes it. */
const compact = (iso: string) => iso.replace(/[-:]/g, '');

/** An all-day event ends before its DTEND, so that is the day after the last day of leave. */
function eventEnd(start: string, end: string): string {
  if (end === LAST_DATE) return `DURATION:P${(Date.parse(end) - Date.parse(start)) / DAY_MS + 1}D`;
  return `DTEND;VALUE=DATE:${compact(new Date(Date.parse(end) + DAY_MS).toISOString().slice(0, 10))}`;
}

function toEvent(request: CalendarRequest): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:leave-${request.id}@leave-planner`,
    `DTSTAMP:${compact(request.createdAt)}`,
    `DTSTART;VALUE=DATE:${compact(request.startDate)}`,
    eventEnd(request.startDate, request.endDate),
    `SUMMARY:${request.personName}`,
    'END:VEVENT',
  ];
}

export function toCalendar(requests: CalendarRequest[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Leave planner//Leave planner//EN',
    ...requests.flatMap(toEvent),
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${line}\r\n`).join('');
}
