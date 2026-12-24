import { countLeaveDays, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 366;

export const LEAVE_TYPES = ['holiday', 'sick', 'other'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export const DEFAULT_LEAVE_TYPE: LeaveType = 'holiday';

export const isLeaveType = (value: unknown): value is LeaveType => (LEAVE_TYPES as readonly unknown[]).includes(value);

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

export function checkRequest(input: unknown): { personId: number; startDate: string; endDate: string; type: LeaveType } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('A request must be an object');
  }
  const { personId, startDate, endDate, type = DEFAULT_LEAVE_TYPE } = input as Record<string, unknown>;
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
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / (24 * 60 * 60 * 1000) + 1;
  if (calendarDays > MAX_CALENDAR_DAYS) {
    throw new ValidationError(`A request can cover at most ${MAX_CALENDAR_DAYS} calendar days`);
  }
  if (countLeaveDays(startDate, endDate) === 0) {
    throw new ValidationError('The period has no working day');
  }
  if (!isLeaveType(type)) {
    throw new ValidationError('Type must be holiday, sick or other');
  }
  return { personId, startDate, endDate, type };
}
