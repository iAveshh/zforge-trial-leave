import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTestFinished } from 'vitest';

export const migrations = fileURLToPath(new URL('../db/migrations', import.meta.url));

/** The number of the repository's newest migration, so that a new migration breaks no test. */
export const newestMigration = Math.max(...readdirSync(migrations).map((name) => Number.parseInt(name, 10)));

/** A temporary folder holding the given files, removed when the test ends. */
export function tempFolder(files: Record<string, string> = {}): string {
  const folder = mkdtempSync(join(tmpdir(), 'leave-test-'));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), content);
  return folder;
}
