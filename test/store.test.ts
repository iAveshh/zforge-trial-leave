import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { DecisionError, ValidationError } from '../src/leave/rules.js';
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

describe('LeaveStore.answerRequest', () => {
  const week = { startDate: '2027-01-04', endDate: '2027-01-08' };
  const setup = (personId = 2) => {
    const store = newStore();
    return { store, id: store.addRequest({ personId, ...week }).id };
  };
  const refusal = (answer: () => unknown) => {
    try {
      answer();
    } catch (error) {
      if (error instanceof DecisionError) return error.status;
      throw error;
    }
    return undefined;
  };

  it.each(['approved', 'declined'])('lets a manager set %s', (decision) => {
    const { store, id } = setup();
    expect(store.answerRequest(id, decision, 6)).toMatchObject({ id, status: decision });
    expect(store.listRequests()).toMatchObject([{ status: decision }]);
  });

  it.each([
    ['an unknown decision', 'pending', 6],
    ['no decision', undefined, 6],
    ['no actor', 'approved', undefined],
    ['a text actor', 'approved', '6'],
    ['actor zero', 'approved', 0],
    ['a fraction as actor', 'approved', 1.5],
  ])('refuses %s with 400', (_name, decision, actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.answerRequest(id, decision, actorId))).toBe(400);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each([1, 99])('refuses actor %d, not a manager, with 403', (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.answerRequest(id, 'approved', actorId))).toBe(403);
    expect(refusal(() => store.answerRequest(999, 'approved', actorId))).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses an unknown request with 404', () => {
    expect(refusal(() => newStore().answerRequest(999, 'approved', 6))).toBe(404);
  });

  it("refuses the manager's own request with 403", () => {
    const { store, id } = setup(6);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toBe(403);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses a second answer with 409 and keeps the first', () => {
    const { store, id } = setup();
    store.answerRequest(id, 'declined', 6);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toBe(409);
    expect(store.listRequests()).toMatchObject([{ status: 'declined' }]);
  });
});
