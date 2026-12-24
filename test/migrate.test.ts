import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { migrate } from '../src/db/migrate.js';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { migrations, tempFolder } from './helpers.js';

const tables = (db: DatabaseSync) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name);

describe('migrate', () => {
  it('applies once and does nothing the second time', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    expect(migrate(db, folder)).toEqual(['001_a.sql']);
    expect(migrate(db, folder)).toEqual([]);
  });

  it('runs in number order', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({
      '010_c.sql': 'INSERT INTO log VALUES (10);',
      '002_b.sql': 'INSERT INTO log VALUES (2);',
      '001_a.sql': 'CREATE TABLE log (n);',
    });
    expect(migrate(db, folder)).toEqual(['001_a.sql', '002_b.sql', '010_c.sql']);
    expect(db.prepare('SELECT n FROM log ORDER BY rowid').all().map((row) => row.n)).toEqual([2, 10]);
  });

  it('throws on two files with one number and leaves the database as it was', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    migrate(db, folder);
    writeFileSync(join(folder, '002_b.sql'), 'CREATE TABLE b (x);');
    writeFileSync(join(folder, '002_c.sql'), 'CREATE TABLE c (x);');

    expect(() => migrate(db, folder)).toThrow(/number 002: 002_b\.sql and 002_c\.sql/);
    expect(tables(db)).toEqual(['a', 'schema_migrations']);
    expect(db.prepare('SELECT name FROM schema_migrations').all()).toHaveLength(1);
  });

  it('rolls a failing file back wholly, and keeps the ones before it', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({
      '001_a.sql': 'CREATE TABLE a (x);',
      '002_b.sql': 'CREATE TABLE b (x); INSERT INTO nowhere VALUES (1);',
    });
    expect(() => migrate(db, folder)).toThrow(/002_b\.sql/);
    expect(tables(db)).toEqual(['a', 'schema_migrations']);
    expect(db.prepare('SELECT name FROM schema_migrations').all().map((row) => row.name)).toEqual(['001_a.sql']);
  });

  it('leaves an empty database empty when the first file fails', () => {
    const db = new DatabaseSync(':memory:');
    expect(() => migrate(db, tempFolder({ '001_a.sql': 'nonsense' }))).toThrow(/001_a\.sql/);
    expect(tables(db)).toEqual([]);
  });

  it('names the file and keeps the real error when the rollback fails too', () => {
    const db = new DatabaseSync(':memory:');
    // OR ROLLBACK ends the transaction itself, so the ROLLBACK after it fails.
    const folder = tempFolder({
      '001_a.sql': 'CREATE TABLE a (x UNIQUE); INSERT INTO a VALUES (1); INSERT OR ROLLBACK INTO a VALUES (1);',
    });
    expect(() => migrate(db, folder)).toThrow(/001_a\.sql failed: UNIQUE constraint failed/);
  });

  it.each([
    'BEGIN; CREATE TABLE b (x);',
    'CREATE TABLE b (x); COMMIT;',
    'rollback',
    'CREATE TABLE b (x);\n-- done\nEND TRANSACTION;',
    'CREATE TRIGGER t AFTER INSERT ON log BEGIN SELECT 1; END; /* then */ COMMIT;',
  ])('refuses %j before anything runs', (sql) => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE log (n);', '002_b.sql': sql });
    expect(() => migrate(db, folder)).toThrow(/002_b\.sql.*BEGIN, COMMIT or ROLLBACK/);
    expect(tables(db)).toEqual([]);
  });

  it('allows those words in comments, strings, quoted names and trigger bodies', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({
      '001_a.sql': `-- ; BEGIN
        /* ; COMMIT; */
        CREATE TABLE log ("; rollback" TEXT);
        INSERT INTO log VALUES ('it''s; COMMIT; -- not a comment');
        CREATE TEMP TRIGGER t AFTER INSERT ON log BEGIN
          SELECT CASE WHEN 1 THEN 2 END;
          SELECT RAISE(ROLLBACK, 'no') WHERE 0;
        END;`,
    });
    expect(migrate(db, folder)).toEqual(['001_a.sql']);
  });

  it.each(['1_a.sql', '001-a.sql', '001_a.txt', 'notes.md'])('throws on the file name %s', (name) => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_ok.sql': 'CREATE TABLE a (x);', [name]: '' });
    expect(() => migrate(db, folder)).toThrow(name);
    expect(tables(db)).toEqual([]);
  });

  it('throws when an applied file is missing, before running anything', () => {
    const db = new DatabaseSync(':memory:');
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    migrate(db, folder);
    rmSync(join(folder, '001_a.sql'));
    writeFileSync(join(folder, '002_b.sql'), 'CREATE TABLE b (x);');

    expect(() => migrate(db, folder)).toThrow(/001_a\.sql/);
    expect(tables(db)).toEqual(['a', 'schema_migrations']);
  });
});

describe('openDatabase', () => {
  it('adds the part of the day to a filled database, and limits its values', () => {
    const before = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const file = join(tempFolder(), 'leave.db');
    const old = openDatabase(file, before);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toEqual(readdirSync(migrations).sort().slice(1));
    expect(db.prepare('SELECT day_part FROM leave_requests').all().map((row) => row.day_part)).toEqual([null]);
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ dayPart: null, days: 5 }]);
    expect(() => db.exec("UPDATE leave_requests SET day_part = 'evening'")).toThrow(/CHECK/);
    db.exec("UPDATE leave_requests SET day_part = 'morning'");
    db.exec("UPDATE leave_requests SET day_part = 'afternoon'");
    db.close();
  });

  it('makes the folder of the database file', () => {
    const file = join(tempFolder(), 'not', 'yet', 'leave.db');
    const { db } = openDatabase(file, migrations);
    db.close();
    expect(existsSync(file)).toBe(true);
  });

  it('keeps requests from before the note column and gives them a null note', () => {
    const file = join(tempFolder(), 'leave.db');
    const before = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const old = openDatabase(file, before);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toContain('002_add_note.sql');
    expect(new LeaveStore(db).listRequests()).toMatchObject([{ personId: 1, startDate: '2027-01-04', note: null }]);
    db.close();
  });

  it('gives the people of a database with only 001 their teams and keeps its request', () => {
    const file = join(tempFolder(), 'leave.db');
    const onlyFirst = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const first = openDatabase(file, onlyFirst);
    first.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (4, '2027-01-04', '2027-01-08')");
    const people = first.db.prepare('SELECT id, name, role FROM people ORDER BY id').all();
    const requests = first.db.prepare('SELECT * FROM leave_requests').all();
    first.db.close();

    const second = openDatabase(file, migrations);
    expect(second.applied).toEqual(readdirSync(migrations).sort().slice(1));
    expect(second.db.prepare('SELECT id, name, role FROM people ORDER BY id').all()).toEqual(people);
    expect(second.db.prepare('SELECT * FROM leave_requests').all()).toMatchObject(requests);
    expect(second.db.prepare('SELECT team FROM people ORDER BY id').all().map((row) => row.team)).toEqual([
      'Maple',
      'Maple',
      'Maple',
      'Cedar',
      'Cedar',
      'Cedar',
    ]);
    second.db.close();
  });

  it('keeps the data and runs no migration twice when opened again', () => {
    const file = join(tempFolder(), 'leave.db');
    const first = openDatabase(file, migrations);
    expect(first.applied).toEqual(readdirSync(migrations).sort());
    first.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    first.db.close();

    const second = openDatabase(file, migrations);
    expect(second.applied).toEqual([]);
    expect(second.db.prepare('SELECT id FROM leave_requests').all()).toHaveLength(1);
    second.db.close();
  });

  it('adds the start date index to a filled database and keeps its requests', () => {
    const file = join(tempFolder(), 'leave.db');
    const names = readdirSync(migrations).filter((name) => /^00[1-4]_/.test(name));
    const before = tempFolder(
      Object.fromEntries(names.map((name) => [name, readFileSync(join(migrations, name), 'utf8')])),
    );
    const old = openDatabase(file, before);
    old.db.exec(`INSERT INTO leave_requests (person_id, start_date, end_date) VALUES
      (1, '2027-02-01', '2027-02-05'), (4, '2027-01-04', '2027-01-08')`);
    const requests = old.db.prepare('SELECT * FROM leave_requests ORDER BY id').all();
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toEqual(expect.arrayContaining([expect.stringMatching(/_index_start_date\.sql$/)]));
    expect(
      db.prepare('PRAGMA index_info(leave_requests_start_date_id)').all().map((row) => row.name),
    ).toEqual(['start_date', 'id']);
    expect(
      db.prepare("SELECT tbl_name FROM sqlite_master WHERE name = 'leave_requests_start_date_id'").get(),
    ).toMatchObject({ tbl_name: 'leave_requests' });
    expect(db.prepare('SELECT * FROM leave_requests ORDER BY id').all()).toMatchObject(requests);
    db.close();
  });

  it('gives the requests of the previous version the type holiday and changes nothing else', () => {
    const db = new DatabaseSync(':memory:');
    const first = readFileSync(join(migrations, '001_first.sql'), 'utf8');
    migrate(db, tempFolder({ '001_first.sql': first }));
    db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (2, '2027-01-04', '2027-01-08')");
    const before = db.prepare('SELECT * FROM leave_requests').all();

    expect(migrate(db, migrations)).toContain('006_add_leave_type.sql');
    expect(db.prepare('SELECT * FROM leave_requests').all()).toMatchObject([{ ...before[0], type: 'holiday' }]);
    expect(() => db.exec("UPDATE leave_requests SET type = 'vacation'")).toThrow(/CHECK/);
  });

  it('gives the people of a first-version database 25 days and keeps its requests', () => {
    const firstVersion = tempFolder();
    copyFileSync(join(migrations, '001_first.sql'), join(firstVersion, '001_first.sql'));
    const file = join(tempFolder(), 'leave.db');
    const old = openDatabase(file, firstVersion);
    old.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (1, '2027-01-04', '2027-01-08')");
    const requests = old.db.prepare('SELECT * FROM leave_requests').all();
    old.db.close();

    const { db, applied } = openDatabase(file, migrations);
    expect(applied).toContain('007_allowance.sql');
    expect(db.prepare('SELECT * FROM leave_requests').all()).toMatchObject(requests);
    expect(db.prepare('SELECT allowance_days FROM people').all().map((row) => row.allowance_days)).toEqual([
      25, 25, 25, 25, 25, 25,
    ]);
    db.close();
  });
});
