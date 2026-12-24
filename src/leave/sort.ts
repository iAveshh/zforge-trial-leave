import type { LeaveRequest } from '../db/store.js';

export const SORT_KEYS = ['name', 'start', 'days'] as const;

export type SortKey = (typeof SORT_KEYS)[number];

export const isSortKey = (value: string): value is SortKey => (SORT_KEYS as readonly string[]).includes(value);

// 'accent': letter case is ignored, accents are not.
const names = new Intl.Collator('en', { sensitivity: 'accent' });

const COMPARE: Record<SortKey, (a: LeaveRequest, b: LeaveRequest) => number> = {
  name: (a, b) => names.compare(a.personName, b.personName),
  start: () => 0,
  days: (a, b) => a.days - b.days,
};

/** A sorted copy. The list must be in start date, then id order: the sort is stable, so ties keep it. */
export function sortRequests(requests: LeaveRequest[], key: SortKey): LeaveRequest[] {
  return [...requests].sort(COMPARE[key]);
}
