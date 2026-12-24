import { isIsoDate } from '../leave/days.js';

// English, to match the pages' lang="en". Fixed here so the text does not depend on the Node build.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A YYYY-MM-DD date as "4 Jan 2027". Anything that is not a real ISO date is returned unchanged. */
export function formatDate(value: string): string {
  if (!isIsoDate(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${year}`;
}
