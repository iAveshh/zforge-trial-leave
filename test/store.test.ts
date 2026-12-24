import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { ValidationError } from '../src/leave/rules.js';
import { migrations } from './helpers.js';

const newStore = () => new LeaveStore(openDatabase(':memory:', migrations).db);

describe('LeaveStore', () => {
  it('has six people, one of them a manager', () => {
    const people = newStore().listPeople();
    expect(people).toHaveLength(6);
    expect(people.filter((person) => person.role === 'manager')).toHaveLength(1);
  });

  it('finds a person, or nothing', () => {
    const store = newStore();
    expect(store.getPerson(1)).toEqual(store.listPeople().find((person) => person.id === 1));
    expect(store.getPerson(99)).toBeUndefined();
  });

  it('adds a pending request with its leave days', () => {
    const store = newStore();
    const added = store.addRequest({ personId: 2, startDate: '2027-01-08', endDate: '2027-01-11' });
    expect(added).toMatchObject({
      personId: 2,
      personName: store.getPerson(2)?.name,
      startDate: '2027-01-08',
      endDate: '2027-01-11',
      status: 'pending',
      days: 2,
    });
    expect(added.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(store.listRequests()).toEqual([added]);
  });

  it('lists by start date, and one person when asked', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-03-01', endDate: '2027-03-02' });
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    expect(store.listRequests().map((r) => r.personId)).toEqual([2, 1]);
    expect(store.listRequests({ personId: 1 }).map((r) => r.startDate)).toEqual(['2027-03-01']);
  });

  it('lists the requests that have a day in the period', () => {
    const store = newStore();
    for (const [startDate, endDate] of [
      ['2027-02-01', '2027-02-05'], // before
      ['2027-02-04', '2027-02-08'], // touches from
      ['2027-02-09', '2027-02-10'], // inside
      ['2027-02-12', '2027-02-16'], // touches to
      ['2027-02-01', '2027-02-09'], // starts before
      ['2027-02-10', '2027-02-19'], // ends after
      ['2027-02-01', '2027-02-19'], // covers it
      ['2027-02-15', '2027-02-16'], // after
    ]) {
      store.addRequest({ personId: 1, startDate, endDate });
    }
    const ids = (filter: { from?: string; to?: string }) => store.listRequests(filter).map((r) => r.id);
    expect(ids({ from: '2027-02-08', to: '2027-02-12' })).toEqual([5, 7, 2, 3, 6, 4]);
    expect(ids({ from: '2027-02-08' })).toEqual([5, 7, 2, 3, 6, 4, 8]);
    expect(ids({ to: '2027-02-12' })).toEqual([1, 5, 7, 2, 3, 6, 4]);
    expect(ids({})).toEqual([1, 5, 7, 2, 3, 6, 4, 8]);
  });

  it('refuses an unknown person', () => {
    const store = newStore();
    expect(() => store.addRequest({ personId: 99, startDate: '2027-01-04', endDate: '2027-01-04' })).toThrow(
      ValidationError,
    );
    expect(store.listRequests()).toEqual([]);
  });

  it('refuses a request that breaks the rules', () => {
    expect(() => newStore().addRequest({ personId: 1, startDate: '2027-01-08', endDate: '2027-01-04' })).toThrow(
      ValidationError,
    );
  });
});
