import { countLeaveDays, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 366;

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

export type DayPart = 'morning' | 'afternoon';

const isDayPart = (value: unknown): value is DayPart => value === 'morning' || value === 'afternoon';

export function checkRequest(input: unknown): {
  personId: number;
  startDate: string;
  endDate: string;
  dayPart: DayPart | null;
} {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('A request must be an object');
  }
  const { personId, startDate, endDate, dayPart = null } = input as Record<string, unknown>;
  if (typeof personId !== 'number' || !Number.isSafeInteger(personId) || personId < 1) {
    throw new ValidationError('Person must be a positive whole number');
  }
  if (typeof startDate !== 'string' || !isIsoDate(startDate)) {
    throw new ValidationError('Start date must be a real date as YYYY-MM-DD');
  }
  if (typeof endDate !== 'string' || !isIsoDate(endDate)) {
    throw new ValidationError('End date must be a real date as YYYY-MM-DD');
  }
  if (endDate < startDate) {
    throw new ValidationError('End date must not be before the start date');
  }
  if (dayPart !== null && !isDayPart(dayPart)) {
    throw new ValidationError('Part of the day must be morning or afternoon');
  }
  if (dayPart !== null && startDate !== endDate) {
    throw new ValidationError('Half a day needs the same first and last day');
  }
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / (24 * 60 * 60 * 1000) + 1;
  if (calendarDays > MAX_CALENDAR_DAYS) {
    throw new ValidationError(`A request can cover at most ${MAX_CALENDAR_DAYS} calendar days`);
  }
  if (countLeaveDays(startDate, endDate) === 0) {
    throw new ValidationError('The period has no working day');
  }
  return { personId, startDate, endDate, dayPart };
}
