import { countLeaveDays, isIsoDate } from './days.js';

const MAX_CALENDAR_DAYS = 366;
const MAX_NOTE_LENGTH = 200;

/** Input that breaks a rule. The message is shown to the user. */
export class ValidationError extends Error {
  override name = 'ValidationError';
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

export function checkRequest(input: unknown): {
  personId: number;
  startDate: string;
  endDate: string;
  note: string | null;
} {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('A request must be an object');
  }
  const { personId, startDate, endDate, note } = input as Record<string, unknown>;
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
  return { personId, startDate, endDate, note: checkNote(note) };
}
