import { DatabaseSync } from 'node:sqlite';
import { expect, it, onTestFinished } from 'vitest';
import { countStatements } from './count-statements.js';

it('counts every execution, also repeated ones of one prepared statement, and exec', () => {
  const db = new DatabaseSync(':memory:');
  onTestFinished(() => db.close());
  const executed = countStatements(db);
  const create = 'CREATE TABLE t (n INTEGER)';
  const insert = 'INSERT INTO t (n) VALUES (?)';
  const select = 'SELECT n FROM t ORDER BY n';

  db.exec(create);
  const inserting = db.prepare(insert);
  const selecting = db.prepare(select);
  expect(executed).toEqual([create]); // preparing alone is not an execution

  inserting.run(1);
  inserting.run(2);
  expect(selecting.get()?.n).toBe(1);
  expect(selecting.get()?.n).toBe(1);
  expect(selecting.all()).toHaveLength(2);
  expect(selecting.all()).toHaveLength(2);
  expect([...selecting.iterate()]).toHaveLength(2);
  expect([...selecting.iterate()]).toHaveLength(2);

  expect(executed).toEqual([create, insert, insert, select, select, select, select, select, select]);
});
