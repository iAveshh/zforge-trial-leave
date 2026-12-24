import { countLeaveDays, DAY_MS, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 366;
const MAX_DAYS_AHEAD = 730;

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

/** A refused answer to a request. The status is the HTTP status; the message is shown to the user. */
export class DecisionError extends Error {
  override name = 'DecisionError';
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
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
  const latestStart = new Date(Date.parse(todayDate) + MAX_DAYS_AHEAD * DAY_MS).toISOString().slice(0, 10);
  if (startDate > latestStart) {
    throw new ValidationError(`Start date must be no later than ${latestStart} (${MAX_DAYS_AHEAD} days after today)`);
  }
  if (endDate < startDate) {
    throw new ValidationError('End date must not be before the start date');
  }
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1;
  if (calendarDays > MAX_CALENDAR_DAYS) {
    throw new ValidationError(`A request can cover at most ${MAX_CALENDAR_DAYS} calendar days`);
  }
  if (countLeaveDays(startDate, endDate) === 0) {
    throw new ValidationError('The period has no working day');
  }
  return { personId, startDate, endDate };
}

/** The period of an export. Either end may be left out; there is no length limit. */
export function checkPeriod(from: string | undefined, to: string | undefined): { from?: string; to?: string } {
  for (const [name, value] of [['from', from], ['to', to]] as const) {
    if (value !== undefined && !isIsoDate(value)) {
      throw new ValidationError(`${name} must be a real date as YYYY-MM-DD`);
    }
  }
  if (from !== undefined && to !== undefined && to < from) {
    throw new ValidationError('to must not be before from');
  }
  return { from, to };
}
