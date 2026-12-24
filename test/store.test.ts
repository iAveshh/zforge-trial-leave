import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { migrate } from '../src/db/migrate.js';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { DecisionError, ValidationError } from '../src/leave/rules.js';
import { migrations, tempFolder } from './helpers.js';

const today = () => new Date('2027-01-04T12:00:00Z');
const newStore = () => new LeaveStore(openDatabase(':memory:', migrations).db, today);

describe('LeaveStore', () => {
  it('has six people, one of them a manager', () => {
    const people = newStore().listPeople();
    expect(people).toHaveLength(6);
    expect(people.filter((person) => person.role === 'manager')).toHaveLength(1);
  });

  it('puts three people in Maple and three in Cedar', () => {
    const teams = newStore().listPeople().map((person) => [person.id, person.team]);
    expect(teams).toEqual([
      [1, 'Maple'],
      [2, 'Maple'],
      [3, 'Maple'],
      [4, 'Cedar'],
      [5, 'Cedar'],
      [6, 'Cedar'],
    ]);
    expect(newStore().getPerson(4)?.team).toBe('Cedar');
  });

  it.each([
    [null, /NOT NULL/],
    ['', /CHECK/],
  ])('refuses a person whose team is %j', (team, message) => {
    const { db } = openDatabase(':memory:', migrations);
    const insert = db.prepare("INSERT INTO people (id, name, role, team) VALUES (7, 'Gus Lind', 'employee', ?)");
    expect(() => insert.run(team)).toThrow(message);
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

  it.each(['morning', 'afternoon'])('stores half a day in the %s as 0.5 days', (dayPart) => {
    const store = newStore();
    const added = store.addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-04', dayPart });
    expect(added).toMatchObject({ dayPart, days: 0.5 });
    expect(store.listRequests()).toEqual([added]);
  });

  it('stores whole days with no part of the day', () => {
    const added = newStore().addRequest({ personId: 2, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(added).toMatchObject({ dayPart: null, days: 5 });
  });

  it('lists by start date, and one person when asked', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-03-01', endDate: '2027-03-02' });
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02' });
    expect(store.listRequests().map((r) => r.personId)).toEqual([2, 1]);
    expect(store.listRequests({ personId: 1 }).map((r) => r.startDate)).toEqual(['2027-03-01']);
  });

  it('stores the type, holiday when none is given', () => {
    const store = newStore();
    const week = { personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' };
    expect(store.addRequest({ ...week, type: 'sick' }).type).toBe('sick');
    expect(store.addRequest({ ...week, personId: 2 }).type).toBe('holiday');
    expect(store.listRequests().map((r) => r.type)).toEqual(['sick', 'holiday']);
  });

  it('reads the unfiltered list in the order of the start date index', () => {
    const { db } = openDatabase(':memory:', migrations);
    const prepare = vi.spyOn(db, 'prepare');
    new LeaveStore(db, today).listRequests();
    expect(prepare).toHaveBeenCalledTimes(1);
    const [sql] = prepare.mock.calls[0]!;
    prepare.mockRestore();

    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((row) => String(row.detail));
    expect(plan.join('\n')).toMatch(/USING (COVERING )?INDEX leave_requests_start_date_id\b/);
    expect(plan.join('\n')).not.toMatch(/TEMP B-TREE/);
    db.close();
  });

  it('lists one team, alone or with one person', () => {
    const store = newStore();
    const later = store.addRequest({ personId: 2, startDate: '2027-03-01', endDate: '2027-03-02' });
    const cedar = store.addRequest({ personId: 4, startDate: '2027-02-01', endDate: '2027-02-02' });
    const first = store.addRequest({ personId: 1, startDate: '2027-02-01', endDate: '2027-02-02' });
    const second = store.addRequest({ personId: 3, startDate: '2027-02-01', endDate: '2027-02-02' });
    expect(store.listRequests({ team: 'Maple' })).toEqual([first, second, later]);
    expect(store.listRequests({ team: 'Cedar' })).toEqual([cedar]);
    expect(store.listRequests({ team: 'Maple', personId: 2 })).toEqual([later]);
    expect(store.listRequests({ team: 'Maple', personId: 4 })).toEqual([]);
    expect(store.listRequests({ team: '' })).toEqual([]);
    expect(store.listRequests({ team: "' OR '1'='1" })).toEqual([]);
  });

  it('lists the requests that have a day in the period', () => {
    const store = newStore();
    for (const [personId, startDate, endDate] of [
      [1, '2027-02-01', '2027-02-05'], // before
      [2, '2027-02-04', '2027-02-08'], // touches from
      [1, '2027-02-09', '2027-02-10'], // inside
      [1, '2027-02-12', '2027-02-16'], // touches to
      [3, '2027-02-01', '2027-02-09'], // starts before
      [4, '2027-02-10', '2027-02-19'], // ends after
      [5, '2027-02-01', '2027-02-19'], // covers it
      [2, '2027-02-15', '2027-02-16'], // after
    ] as const) {
      store.addRequest({ personId, startDate, endDate });
    }
    const ids = (filter: { from?: string; to?: string }) => store.listRequests(filter).map((r) => r.id);
    expect(ids({ from: '2027-02-08', to: '2027-02-12' })).toEqual([5, 7, 2, 3, 6, 4]);
    expect(ids({ from: '2027-02-08' })).toEqual([5, 7, 2, 3, 6, 4, 8]);
    expect(ids({ to: '2027-02-12' })).toEqual([1, 5, 7, 2, 3, 6, 4]);
    expect(ids({})).toEqual([1, 5, 7, 2, 3, 6, 4, 8]);
  });

  it('lists the requests that overlap a period', () => {
    // The earliest request starts on 1 December 2026, so the clock must not be past 8 December.
    const store = new LeaveStore(openDatabase(':memory:', migrations).db, () => new Date('2026-12-01T12:00:00Z'));
    let personId = 0; // a new person each time, since one person's requests may not overlap
    const add = (startDate: string, endDate: string) => store.addRequest({ personId: ++personId, startDate, endDate }).id;
    add('2026-12-30', '2026-12-31');
    const intoIt = add('2026-12-31', '2027-01-01');
    const inside = add('2027-01-11', '2027-01-12');
    const outOfIt = add('2027-01-29', '2027-02-01');
    const around = add('2026-12-01', '2027-02-26');
    add('2027-02-01', '2027-02-02');
    const found = store.listRequestsBetween('2027-01-01', '2027-01-31').map((r) => r.id);
    expect(found).toEqual([around, intoIt, inside, outOfIt]);
  });

  it('stores a note, or null without one', () => {
    const store = newStore();
    const dates = { startDate: '2027-01-04', endDate: '2027-01-08' };
    const withNote = store.addRequest({ personId: 1, ...dates, note: '  Moving house  ' });
    const without = store.addRequest({ personId: 2, ...dates });
    expect(withNote.note).toBe('Moving house');
    expect(without.note).toBeNull();
    expect(store.listRequests()).toEqual([withNote, without]);
  });

  it('refuses an unknown person', () => {
    const store = newStore();
    expect(() => store.addRequest({ personId: 99, startDate: '2027-01-04', endDate: '2027-01-04' })).toThrow(
      ValidationError,
    );
    expect(store.listRequests()).toEqual([]);
  });

  it('stores nothing for a start more than 7 days ago', () => {
    const store = newStore();
    expect(() => store.addRequest({ personId: 1, startDate: '2026-12-27', endDate: '2027-01-08' })).toThrow(
      'Start date must be no earlier than 2026-12-28 (7 days before today)',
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

  const taken = 'This person already has a request from 2027-01-11 to 2027-01-15 that shares a day with this one';

  const storeWithOneWeek = () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-11', endDate: '2027-01-15' });
    return store;
  };

  it.each([
    ['the same period', '2027-01-11', '2027-01-15'],
    ['an overlap at the start', '2027-01-07', '2027-01-12'],
    ['an overlap at the end', '2027-01-14', '2027-01-19'],
    ['a period inside it', '2027-01-12', '2027-01-13'],
    ['a period around it', '2027-01-07', '2027-01-19'],
    ['only its first day', '2027-01-07', '2027-01-11'],
    ['only its last day', '2027-01-15', '2027-01-19'],
  ])('refuses %s of the same person', (_name, startDate, endDate) => {
    const store = storeWithOneWeek();
    expect(() => store.addRequest({ personId: 1, startDate, endDate })).toThrow(new ValidationError(taken));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['ends the day before', '2027-01-07', '2027-01-10'],
    ['starts the day after', '2027-01-16', '2027-01-19'],
  ])('accepts a period that %s another', (_name, startDate, endDate) => {
    const store = storeWithOneWeek();
    store.addRequest({ personId: 1, startDate, endDate });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('accepts days that only another person has asked for', () => {
    const store = storeWithOneWeek();
    store.addRequest({ personId: 2, startDate: '2027-01-11', endDate: '2027-01-15' });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('refuses a period that shares only weekend days', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-08', endDate: '2027-01-10' });
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-09', endDate: '2027-01-12' })).toThrow(
      new ValidationError(
        'This person already has a request from 2027-01-08 to 2027-01-10 that shares a day with this one',
      ),
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it('names the overlapping request that starts first', () => {
    const store = newStore();
    store.addRequest({ personId: 1, startDate: '2027-01-18', endDate: '2027-01-22' });
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-04 to 2027-01-08',
    );
  });

  const storeWithStatuses = (...stored: [status: string, startDate: string, endDate: string][]) => {
    const { db } = openDatabase(':memory:', migrations);
    const store = new LeaveStore(db, today);
    for (const [status, startDate, endDate] of stored) {
      const { id } = store.addRequest({ personId: 1, startDate, endDate });
      db.prepare('UPDATE leave_requests SET status = ? WHERE id = ?').run(status, id);
    }
    return store;
  };

  it('accepts days of declined requests', () => {
    const store = storeWithStatuses(
      ['declined', '2027-01-04', '2027-01-08'],
      ['declined', '2027-01-11', '2027-01-15'],
    );
    store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-12' });
    expect(store.listRequests()).toHaveLength(3);
  });

  it.each(['pending', 'approved'])('refuses days of a request with the status %s', (status) => {
    const store = storeWithStatuses([status, '2027-01-04', '2027-01-08']);
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' })).toThrow(
      ValidationError,
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it('names the request that is not declined when a declined one overlaps too', () => {
    const store = storeWithStatuses(
      ['declined', '2027-01-04', '2027-01-08'],
      ['pending', '2027-01-18', '2027-01-22'],
    );
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-18 to 2027-01-22',
    );
    expect(store.listRequests()).toHaveLength(2);
  });

  const day = '2027-01-13';
  const takenDay = `This person already has a request from ${day} to ${day} that shares a day with this one`;
  const addDay = (store: LeaveStore, dayPart: string | null) =>
    store.addRequest({ personId: 1, startDate: day, endDate: day, dayPart });

  it.each([
    ['morning', 'afternoon'],
    ['afternoon', 'morning'],
  ])('accepts the other half of a day after the %s', (first, second) => {
    const store = newStore();
    addDay(store, first);
    addDay(store, second);
    expect(store.listRequests()).toMatchObject([
      { dayPart: first, days: 0.5 },
      { dayPart: second, days: 0.5 },
    ]);
  });

  it.each(['morning', 'afternoon'])('refuses a second request for the %s', (dayPart) => {
    const store = newStore();
    addDay(store, dayPart);
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['morning', '2027-01-11'],
    ['morning', '2027-01-13'],
    ['afternoon', '2027-01-15'],
  ])('refuses the %s of %s inside a week of whole days', (dayPart, date) => {
    const store = storeWithOneWeek();
    expect(() => store.addRequest({ personId: 1, startDate: date, endDate: date, dayPart })).toThrow(
      new ValidationError(taken),
    );
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each(['morning', 'afternoon'])('refuses the %s of a day requested whole', (dayPart) => {
    const store = newStore();
    addDay(store, null);
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  it.each([
    ['morning', day, day],
    ['afternoon', day, day],
    ['morning', '2027-01-11', '2027-01-15'],
    ['afternoon', '2027-01-11', '2027-01-15'],
  ])('refuses whole days over a %s request (%s to %s)', (dayPart, startDate, endDate) => {
    const store = newStore();
    addDay(store, dayPart);
    expect(() => store.addRequest({ personId: 1, startDate, endDate })).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(1);
  });

  // The afternoon is stored first, so the other half comes first in the query's order.
  it.each(['morning', 'afternoon', null])('refuses %j when both halves are stored', (dayPart) => {
    const store = newStore();
    addDay(store, 'afternoon');
    addDay(store, 'morning');
    expect(() => addDay(store, dayPart)).toThrow(new ValidationError(takenDay));
    expect(store.listRequests()).toHaveLength(2);
  });

  it.each(['morning', 'afternoon'])('accepts either half after a declined %s', (declined) => {
    for (const dayPart of ['morning', 'afternoon']) {
      const store = newStore();
      store.answerRequest(addDay(store, declined).id, 'declined', 6);
      expect(addDay(store, dayPart)).toMatchObject({ dayPart });
    }
  });

  it('treats an approved half like a pending one', () => {
    const store = newStore();
    store.answerRequest(addDay(store, 'morning').id, 'approved', 6);
    expect(() => addDay(store, 'morning')).toThrow(new ValidationError(takenDay));
    expect(addDay(store, 'afternoon')).toMatchObject({ dayPart: 'afternoon' });
  });

  it('accepts days of cancelled requests', () => {
    const store = storeWithStatuses(['cancelled', '2027-01-04', '2027-01-08']);
    store.addRequest({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' });
    expect(store.listRequests()).toHaveLength(2);
  });

  it('still refuses days that another request holds beside a cancelled one', () => {
    const store = storeWithStatuses(
      ['cancelled', '2027-01-04', '2027-01-08'],
      ['pending', '2027-01-18', '2027-01-22'],
    );
    expect(() => store.addRequest({ personId: 1, startDate: '2027-01-07', endDate: '2027-01-19' })).toThrow(
      'from 2027-01-18 to 2027-01-22',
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

describe('schemaVersion', () => {
  it('is the highest recorded number, also when a lower one was applied later', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);', '010_c.sql': 'CREATE TABLE c (x);' });
    migrate(db, folder);
    writeFileSync(join(folder, '005_b.sql'), 'CREATE TABLE b (x);');
    expect(migrate(db, folder)).toEqual(['005_b.sql']);
    // Both runs can fall in the same second, so make the later time of 005 certain.
    db.exec("UPDATE schema_migrations SET applied_at = '2999-01-01 00:00:00' WHERE name = '005_b.sql'");
    expect(new LeaveStore(db).schemaVersion()).toBe(10);
  });

  it('is 0 without a schema_migrations table', () => {
    expect(new LeaveStore(new DatabaseSync(':memory:')).schemaVersion()).toBe(0);
  });

  it('is 0 when the table records nothing', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db, tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' }));
    db.exec('DELETE FROM schema_migrations');
    expect(new LeaveStore(db).schemaVersion()).toBe(0);
  });
});

describe('LeaveStore.cancelRequest', () => {
  const week = { startDate: '2027-01-04', endDate: '2027-01-08' };
  const setup = (personId = 2) => {
    const store = newStore();
    return { store, id: store.addRequest({ personId, ...week }).id };
  };
  const refusal = (action: () => unknown) => {
    try {
      action();
    } catch (error) {
      if (error instanceof DecisionError) return [error.status, error.message];
      throw error;
    }
    return undefined;
  };

  it.each([2, 6])('lets person %d cancel their own pending request', (personId) => {
    const { store, id } = setup(personId);
    expect(store.cancelRequest(id, personId)).toMatchObject({ id, status: 'cancelled' });
    expect(store.listRequests()).toMatchObject([{ id, status: 'cancelled' }]);
  });

  it.each([undefined, '2', 0, 1.5])('refuses the actor %j with 400', (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.cancelRequest(id, actorId))).toEqual([400, 'actorId must be a positive whole number']);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it('refuses an unknown request with 404', () => {
    expect(refusal(() => newStore().cancelRequest(999, 2))).toEqual([404, 'No such request']);
  });

  it.each([1, 6, 99])("refuses actor %d on another person's request with 403", (actorId) => {
    const { store, id } = setup();
    expect(refusal(() => store.cancelRequest(id, actorId))).toEqual([403, 'You can only cancel your own request']);
    expect(store.listRequests()).toMatchObject([{ status: 'pending' }]);
  });

  it.each(['approved', 'declined', 'cancelled'])('refuses a request that is %s with 409', (status) => {
    const { store, id } = setup();
    if (status === 'cancelled') store.cancelRequest(id, 2);
    else store.answerRequest(id, status, 6);
    expect(refusal(() => store.cancelRequest(id, 2))).toEqual([409, 'Only a pending request can be cancelled']);
    expect(store.listRequests()).toMatchObject([{ status }]);
  });

  it('refuses an answer to a cancelled request with 409', () => {
    const { store, id } = setup();
    store.cancelRequest(id, 2);
    expect(refusal(() => store.answerRequest(id, 'approved', 6))).toEqual([409, 'The request is already answered']);
    expect(store.listRequests()).toMatchObject([{ status: 'cancelled' }]);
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
