import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { holdLock, tempFolder } from './helpers.js';

// A transaction that has read keeps a shared lock: others can read, nobody can commit.
const READING = 'BEGIN; SELECT count(*) FROM a';

describe('openDatabase while another process reads', () => {
  it('lets a write wait for the reader', async () => {
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    const file = join(tempFolder(), 'leave.db');
    const { db } = openDatabase(file, folder);
    await holdLock(file, READING, 1000);
    db.exec('INSERT INTO a VALUES (1)');
    expect(db.prepare('SELECT x FROM a').all().map((row) => row.x)).toEqual([1]);
    db.close();
  });

  it('lets a migration at startup wait for the reader', async () => {
    const folder = tempFolder({ '001_a.sql': 'CREATE TABLE a (x);' });
    const file = join(tempFolder(), 'leave.db');
    openDatabase(file, folder).db.close();
    writeFileSync(join(folder, '002_b.sql'), 'CREATE TABLE b (x);');
    await holdLock(file, READING, 1000);
    const { db, applied } = openDatabase(file, folder);
    expect(applied).toEqual(['002_b.sql']);
    db.close();
  });
});
