// Dates are ISO calendar dates (YYYY-MM-DD), read and counted in UTC only.

import { type Holiday, HOLIDAYS } from './holidays.js';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(`${s}T00:00:00Z`);
  // A day past the end of its month rolls over, so it does not print back as typed.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(s);
}

/** Saturday or Sunday, for a weekday where 0 is Sunday. */
export function isWeekend(weekday: number): boolean {
  return weekday === 0 || weekday === 6;
}

/** Monday to Friday from start to end, both included, without the holidays. */
export function countLeaveDays(start: string, end: string, holidays: readonly Holiday[] = HOLIDAYS): number {
  const closed = new Set(holidays.map((holiday) => holiday.date));
  let days = 0;
  for (let time = Date.parse(start); time <= Date.parse(end); time += DAY_MS) {
    const date = new Date(time);
    const weekday = date.getUTCDay();
    if (!isWeekend(weekday) && !closed.has(date.toISOString().slice(0, 10))) days += 1;
  }
  return days;
}
