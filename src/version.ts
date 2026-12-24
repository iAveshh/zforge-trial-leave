import { readFileSync } from 'node:fs';

/** package.json is one folder above this file, both in src/ and in dist/. */
function readVersion(): string {
  const file = new URL('../package.json', import.meta.url);
  const { version } = JSON.parse(readFileSync(file, 'utf8')) as { version?: unknown };
  if (typeof version !== 'string' || version === '') throw new Error('package.json has no "version" string');
  return version;
}

/** Read once, when the server starts. */
export const VERSION = readVersion();
