import { countLeaveDays, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 366;
const MAX_DAYS_AHEAD = 730;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

export function checkRequest(input: unknown, today: Date): { personId: number; startDate: string; endDate: string } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('A request must be an object');
  }
  const { personId, startDate, endDate } = input as Record<string, unknown>;
  if (typeof personId !== 'number' || !Number.isSafeInteger(personId) || personId < 1) {
    throw new ValidationError('Person must be a positive whole number');
  }
  if (typeof startDate !== 'string' || !isIsoDate(startDate)) {
    throw new ValidationError('Start date must be a real date as YYYY-MM-DD');
  }
  if (typeof endDate !== 'string' || !isIsoDate(endDate)) {
    throw new ValidationError('End date must be a real date as YYYY-MM-DD');
  }
  const todayDate = today.toISOString().slice(0, 10);
  const latestStart = new Date(Date.parse(todayDate) + MAX_DAYS_AHEAD * MS_PER_DAY).toISOString().slice(0, 10);
  if (startDate > latestStart) {
    throw new ValidationError(`Start date must be no later than ${latestStart} (${MAX_DAYS_AHEAD} days after today)`);
  }
  if (endDate < startDate) {
    throw new ValidationError('End date must not be before the start date');
  }
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / MS_PER_DAY + 1;
  if (calendarDays > MAX_CALENDAR_DAYS) {
    throw new ValidationError(`A request can cover at most ${MAX_CALENDAR_DAYS} calendar days`);
  }
  if (countLeaveDays(startDate, endDate) === 0) {
    throw new ValidationError('The period has no working day');
  }
  return { personId, startDate, endDate };
}
