// The public holidays. They are not counted as leave days. Add later ones here, in date order.

export interface Holiday {
  readonly date: string;
  readonly name: string;
}

export const HOLIDAYS: readonly Holiday[] = [
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-01-26', name: 'Republic Day' },
  { date: '2027-03-26', name: 'Good Friday' },
  { date: '2027-12-24', name: 'Christmas holiday' },
];

/** The holidays dated on or after an ISO date. */
export function holidaysFrom(date: string): Holiday[] {
  return HOLIDAYS.filter((holiday) => holiday.date >= date);
}
