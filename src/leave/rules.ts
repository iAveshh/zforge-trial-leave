import { countLeaveDays, DAY_MS, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 90;
const MAX_DAYS_AHEAD = 730;
const MAX_DAYS_BEHIND = 7;
const MAX_NOTE_LENGTH = 200;

export const LEAVE_TYPES = ['holiday', 'sick', 'other'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export const DEFAULT_LEAVE_TYPE: LeaveType = 'holiday';

export const isLeaveType = (value: unknown): value is LeaveType => (LEAVE_TYPES as readonly unknown[]).includes(value);

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

/** A refused answer to or cancellation of a request. The status is the HTTP status; the message is shown to the user. */
export class DecisionError extends Error {
  override name = 'DecisionError';
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

/** The note as it is stored: trimmed, or null when there is none. */
function checkNote(note: unknown): string | null {
  if (note === undefined || note === null) return null;
  if (typeof note !== 'string') throw new ValidationError('Note must be text');
  const trimmed = note.trim();
  if (trimmed === '') return null;
  if (/\p{Cc}/u.test(trimmed)) {
    throw new ValidationError('Note must be a single line without control characters');
  }
  // Spreading counts code points, so an emoji such as 😀 is one character.
  if ([...trimmed].length > MAX_NOTE_LENGTH) {
    throw new ValidationError(`Note can be at most ${MAX_NOTE_LENGTH} characters`);
  }
  return trimmed;
}

export type DayPart = 'morning' | 'afternoon';

const isDayPart = (value: unknown): value is DayPart => value === 'morning' || value === 'afternoon';

export function checkRequest(
  input: unknown,
  today: Date,
): {
  personId: number;
  startDate: string;
  endDate: string;
  type: LeaveType;
  dayPart: DayPart | null;
  note: string | null;
} {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('A request must be an object');
  }
  const { personId, startDate, endDate, type = DEFAULT_LEAVE_TYPE, dayPart = null, note } = input as Record<string, unknown>;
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
  const earliestStart = new Date(Date.parse(todayDate) - MAX_DAYS_BEHIND * DAY_MS).toISOString().slice(0, 10);
  if (startDate < earliestStart) {
    throw new ValidationError(`Start date must be no earlier than ${earliestStart} (${MAX_DAYS_BEHIND} days before today)`);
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
  const calendarDays = (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1;
  if (calendarDays > MAX_CALENDAR_DAYS) {
    throw new ValidationError(`A request can cover at most ${MAX_CALENDAR_DAYS} calendar days`);
  }
  if (countLeaveDays(startDate, endDate) === 0) {
    throw new ValidationError('The period has no working day');
  }
  if (!isLeaveType(type)) {
    throw new ValidationError('Type must be holiday, sick or other');
  }
  return { personId, startDate, endDate, type, dayPart, note: checkNote(note) };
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
