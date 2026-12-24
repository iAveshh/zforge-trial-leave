import type { LeaveRequest } from '../db/store.js';

const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

const field = (value: string) => (/[",\r\n]/.test(value) ? quote(value) : value);

/** A spreadsheet may run a cell that starts like this as a formula, so it gets a ' in front. */
const nameField = (name: string) => quote(/^[=+\-@\t\r\n]/.test(name) ? `'${name}` : name);

/** The requests as CSV with a byte order mark, so that Excel reads it as UTF-8. */
export function requestsCsv(requests: LeaveRequest[]): string {
  const rows = requests.map((request) =>
    [
      nameField(request.personName),
      ...[request.startDate, request.endDate, String(request.days), request.type, request.status].map(field),
    ].join(','),
  );
  return `\uFEFF${['Name,First day,Last day,Days,Type,Status', ...rows].join('\r\n')}\r\n`;
}
