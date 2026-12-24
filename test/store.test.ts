import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { ValidationError } from '../src/leave/rules.js';
import { migrations } from './helpers.js';

const today = () => new Date('2027-01-04T12:00:00Z');
const newStore = () => new LeaveStore(openDatabase(':memory:', migrations).db, today);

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

  it('finds a request, or nothing', () => {
    const store = newStore();
    const added = store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(store.getRequest(added.id)).toEqual(added);
    expect(store.getRequest(added.id + 1)).toBeUndefined();
    expect(store.getRequest(Number('123456789012345678901'))).toBeUndefined();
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

  it('keeps and lists a saved request that now has no leave day', () => {
    const { db } = openDatabase(':memory:', migrations);
    db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (?, ?, ?)').run(
      1,
      '2027-01-01',
      '2027-01-03',
    );
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ startDate: '2027-01-01', days: 0 }]);
  });

  it('reads its clock for each request', () => {
    let now = new Date('2027-01-04T23:59:59Z');
    const store = new LeaveStore(openDatabase(':memory:', migrations).db, () => now);
    const request = { personId: 1, startDate: '2029-01-04', endDate: '2029-01-04' };
    expect(() => store.addRequest(request)).toThrow('730 days after today');
    expect(store.listRequests()).toEqual([]);
    now = new Date('2027-01-05T00:00:00Z');
    expect(store.addRequest(request)).toMatchObject(request);
  });
});
