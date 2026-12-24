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

  it('reads the allowance the database holds', () => {
    const { db } = openDatabase(':memory:', migrations);
    db.exec('UPDATE people SET allowance_days = 10 WHERE id = 2');
    const store = new LeaveStore(db);
    expect(store.getPerson(2)?.allowanceDays).toBe(10);
    expect(store.listPeople().map((person) => person.allowanceDays)).toEqual([25, 10, 25, 25, 25, 25]);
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

describe('allowance in the database', () => {
  const newDb = () => openDatabase(':memory:', migrations).db;
  const allowances = (db: ReturnType<typeof newDb>) =>
    db
      .prepare('SELECT allowance_days FROM people ORDER BY id')
      .all()
      .map((row) => row.allowance_days);

  it('is 25 days for everybody at the start', () => {
    expect(allowances(newDb())).toEqual([25, 25, 25, 25, 25, 25]);
  });

  it('is 25 days for a person added without one', () => {
    const db = newDb();
    db.exec("INSERT INTO people (id, name, role) VALUES (7, 'Gita Rao', 'employee')");
    expect(allowances(db)[6]).toBe(25);
  });

  it('may be 0, on insert and on update', () => {
    const db = newDb();
    db.exec("INSERT INTO people (id, name, role, allowance_days) VALUES (7, 'Gita Rao', 'employee', 0)");
    db.exec('UPDATE people SET allowance_days = 0 WHERE id = 1');
    expect([allowances(db)[0], allowances(db)[6]]).toEqual([0, 0]);
  });

  it.each([-1, null, 2.5, 'abc'])('refuses %j, on insert and on update', (value) => {
    const db = newDb();
    const insert = db.prepare(
      "INSERT INTO people (id, name, role, allowance_days) VALUES (7, 'Gita Rao', 'employee', ?)",
    );
    expect(() => insert.run(value)).toThrow(/constraint failed/);
    expect(() => db.prepare('UPDATE people SET allowance_days = ? WHERE id = 1').run(value)).toThrow(
      /constraint failed/,
    );
    expect(allowances(db)).toEqual([25, 25, 25, 25, 25, 25]);
  });
});
