// Months of the calendar, in UTC only, for the years 0000 to 9999.

import { isWeekend } from './days.js';
import { holidayName } from './holidays.js';

export interface Month {
  year: number;
  /** 1 to 12. */
  month: number;
}

export interface Day {
  /** YYYY-MM-DD */
  date: string;
  day: number;
  /** 0 is Sunday, 6 is Saturday. */
  weekday: number;
}

/** A day of the calendar with the people away on it, and the name of its holiday if it is one. */
export type CalendarDay = Day & { names: string[]; holiday?: string | undefined };

export function parseMonth(text: string): Month | undefined {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : undefined;
}

export function formatMonth({ year, month }: Month): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function currentMonth(now: Date): Month {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function previousMonth({ year, month }: Month): Month | undefined {
  if (month > 1) return { year, month: month - 1 };
  return year > 0 ? { year: year - 1, month: 12 } : undefined;
}

export function nextMonth({ year, month }: Month): Month | undefined {
  if (month < 12) return { year, month: month + 1 };
  return year < 9999 ? { year: year + 1, month: 1 } : undefined;
}

export interface Absence {
  personId: number;
  personName: string;
  startDate: string;
  endDate: string;
}

/** The people away on a day, once each, in alphabetical order. Nobody at a weekend or on a holiday. Every status counts. */
export function namesAway(day: Day, requests: Absence[]): string[] {
  if (isWeekend(day.weekday) || holidayName(day.date) !== undefined) return [];
  const people = new Map<number, string>();
  for (const request of requests) {
    if (request.startDate <= day.date && day.date <= request.endDate) people.set(request.personId, request.personName);
  }
  return [...people.values()].sort((a, b) => a.localeCompare(b, 'en'));
}

export function daysOfMonth(month: Month): Day[] {
  const date = new Date(0);
  // Day 0 of the following month is the last day of this one. Unlike Date.UTC, this keeps years below 100.
  date.setUTCFullYear(month.year, month.month, 0);
  const count = date.getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    date.setUTCFullYear(month.year, month.month - 1, index + 1);
    return {
      date: `${formatMonth(month)}-${String(index + 1).padStart(2, '0')}`,
      day: index + 1,
      weekday: date.getUTCDay(),
    };
  });
}
