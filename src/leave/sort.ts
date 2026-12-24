import type { LeaveRequest } from '../db/store.js';

// 'accent': letter case is ignored, accents are not.
const names = new Intl.Collator('en', { sensitivity: 'accent' });

const COMPARE = {
  name: (a: LeaveRequest, b: LeaveRequest) => names.compare(a.personName, b.personName),
  start: () => 0,
  days: (a: LeaveRequest, b: LeaveRequest) => a.days - b.days,
};

export type SortKey = keyof typeof COMPARE;

export const isSortKey = (value: string): value is SortKey => Object.hasOwn(COMPARE, value);

/** A sorted copy. The list must be in start date, then id order: the sort is stable, so ties keep it. */
export function sortRequests(requests: LeaveRequest[], key: SortKey): LeaveRequest[] {
  return [...requests].sort(COMPARE[key]);
}
