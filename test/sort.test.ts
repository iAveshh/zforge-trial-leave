import { describe, expect, it } from 'vitest';
import type { LeaveRequest } from '../src/db/store.js';
import { sortRequests } from '../src/leave/sort.js';

const request = (id: number, personName: string, startDate: string, days: number): LeaveRequest => ({
  type: 'holiday', dayPart: null,
  note: null,
  id,
  personId: id,
  personName,
  startDate,
  endDate: startDate,
  status: 'pending',
  createdAt: '2026-12-01T00:00:00Z',
  days,
});

// In the store's order: start date, then id.
const stored = [
  request(1, 'Carla', '2027-01-04', 10),
  request(3, 'ben', '2027-01-04', 2),
  request(2, 'Ben', '2027-01-11', 2),
  request(4, 'Asha', '2027-01-18', 5),
  request(5, 'ben', '2027-01-25', 5),
];
const ids = (requests: LeaveRequest[]) => requests.map((each) => each.id);

describe('sortRequests', () => {
  it('orders by name without regard to letter case, equal names by start date', () => {
    expect(ids(sortRequests(stored, 'name'))).toEqual([4, 3, 2, 5, 1]);
  });

  it('keeps the start date order it was given', () => {
    expect(ids(sortRequests(stored, 'start'))).toEqual([1, 3, 2, 4, 5]);
  });

  it('orders by days as numbers, equal counts by start date', () => {
    expect(ids(sortRequests(stored, 'days'))).toEqual([3, 2, 4, 5, 1]);
  });

  it('does not change the list it was given', () => {
    sortRequests(stored, 'name');
    expect(ids(stored)).toEqual([1, 3, 2, 4, 5]);
  });
});
