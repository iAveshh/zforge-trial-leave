// Copies the database, also while the server runs: node scripts/backup.mjs <target file>
import { closeSync, openSync, rmSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Creates the target as an empty file, which fails if anything is already there. */
function claim(target) {
  try {
    closeSync(openSync(target, 'wx'));
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`${target} already exists and is not overwritten`);
    throw error;
  }
}

function backup(source, target) {
  // Read only, so a missing source is an error and is not created.
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    // Wait for a write of the server to finish. The constructor's timeout option is newer than Node 22.13.
    db.exec('PRAGMA busy_timeout = 5000');
    claim(target);
    try {
      db.prepare('VACUUM INTO ?').run(target);
    } catch (error) {
      rmSync(target, { force: true });
      throw error;
    }
  } finally {
    db.close();
  }
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error('Usage: node scripts/backup.mjs <target file>');
  process.exitCode = 1;
} else {
  const source = process.env.DATABASE_FILE || 'data/leave.db';
  try {
    // resolve() drops a trailing separator, which would turn a missing folder into a file name.
    if (args[0].endsWith('/') || args[0].endsWith(sep)) throw new Error(`${args[0]} names a folder, not a file`);
    // A full path, so that SQLite cannot read a name such as ":memory:" as anything but a file.
    backup(source, resolve(args[0]));
    console.log(`Backed up to ${resolve(args[0])}`);
  } catch (error) {
    console.error(`Backup of ${source} failed: ${error.message}`);
    process.exitCode = 1;
  }
}
