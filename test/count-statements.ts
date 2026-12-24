import type { DatabaseSync } from 'node:sqlite';

const METHODS = ['run', 'get', 'all', 'iterate'] as const;

/**
 * Records the SQL of every execution on the database from now on, and returns the live list.
 * Call it before anything prepares a statement that will be counted.
 */
export function countStatements(db: DatabaseSync): string[] {
  const executed: string[] = [];
  const prepare = db.prepare.bind(db);
  const exec = db.exec.bind(db);
  db.prepare = (...args: Parameters<DatabaseSync['prepare']>) => {
    const statement = prepare(...args);
    for (const method of METHODS) {
      const original = (statement[method] as (...params: unknown[]) => unknown).bind(statement);
      Object.assign(statement, {
        [method]: (...params: unknown[]) => {
          executed.push(args[0]);
          return original(...params);
        },
      });
    }
    return statement;
  };
  db.exec = (sql: string) => {
    executed.push(sql);
    exec(sql);
  };
  // A tag store (newer Node) runs statements without prepare; fail loudly rather than miss them.
  if ('createTagStore' in db) {
    Object.assign(db, {
      createTagStore: () => {
        throw new Error('countStatements does not count tag store executions');
      },
    });
  }
  return executed;
}
