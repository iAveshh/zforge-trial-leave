// The days of leave per person and type in one year.

import { countLeaveDays } from './days.js';
import type { DayPart, LeaveType } from './rules.js';

export interface CountedRequest {
  personId: number;
  type: LeaveType;
  startDate: string;
  endDate: string;
  /** null for whole days. */
  dayPart: DayPart | null;
  status: string;
}

export interface ReportRow<P> {
  person: P;
  days: Record<LeaveType, number>;
  total: number;
}

/** Any other status, such as declined or cancelled, is left out. */
const COUNTED_STATUSES = ['pending', 'approved'];

/** A year written as exactly four digits. */
export function parseYear(text: string): string | undefined {
  return /^\d{4}$/.test(text) ? text : undefined;
}

/** One row per person, in the order given. Only the days inside the year count. `year` is four digits. */
export function leaveReport<P extends { id: number }>(
  year: string,
  people: readonly P[],
  requests: readonly CountedRequest[],
): ReportRow<P>[] {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const rows = new Map(
    people.map((person): [number, ReportRow<P>] => [
      person.id,
      { person, days: { holiday: 0, sick: 0, other: 0 }, total: 0 },
    ]),
  );
  for (const { personId, type, startDate, endDate, dayPart, status } of requests) {
    const row = rows.get(personId);
    if (!row || !COUNTED_STATUSES.includes(status) || startDate > last || endDate < first) continue;
    // A half day has one date, which the line above has placed in the year.
    const days =
      dayPart === null
        ? countLeaveDays(startDate < first ? first : startDate, endDate > last ? last : endDate)
        : 0.5;
    row.days[type] += days;
    row.total += days;
  }
  return [...rows.values()];
}
