# Plan: show the app version in a page footer (issue-13)

Tier: medium. Spec: `zforge-evidence/issue-13/spec.md`.

Two tasks, in order; each leaves the tests and the build green. The only commands are `npm ci`, `npm test` and `npm run build`. Run `npm ci` first if `node_modules/` is missing. No new dependency, migration or configuration change.

| Acceptance criterion | Task |
|---|---|
| 1. Footer on the three pages | 2 |
| 2. `/health` reports the version | 1 |
| 3. A copied build shows the copy's version | 1 (`/health`), 2 (footer) |
| 4. A copy with no version string does not start | 1 |

## Task 1: read the version and report it in the health check

Files: `src/version.ts` (new), `src/web/app.ts`, `test/app.test.ts`, `test/server.test.ts`, `README.md`.

### Failing tests first

In `test/app.test.ts`, add the import and the constant:

```ts
import { readFileSync } from 'node:fs';
```

```ts
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
```

and in `answers the health check` replace the last assertion with:

```ts
expect(await response.json()).toEqual({ ok: true, version });
```

In `test/server.test.ts`, let `start` take a working directory and run the server by its full path, so it can differ from the app's folder. Existing calls stay as they are:

```ts
async function start(project: string, databaseFile: string, cwd = project) {
  const child: ChildProcess = spawn(process.execPath, [join(project, 'dist', 'server.js')], {
    cwd,
```

(the rest of `start` is unchanged). Add below `start`:

```ts
/** Builds a copy of the project, then copies only what the app needs to run, with the given version. */
function copyBuiltApp(version: unknown): string {
  const project = copyProject();
  expect(spawnSync('npm run build', { cwd: project, shell: true }).status).toBe(0);
  const app = tempFolder();
  for (const name of ['dist', 'db', 'package.json']) {
    cpSync(join(project, name), join(app, name), { recursive: true });
  }
  const file = join(app, 'package.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), version }));
  return app;
}

describe('copied app', { timeout: 60_000 }, () => {
  it('shows the version of its own package.json from any working directory', async () => {
    const app = copyBuiltApp('9.9.9-<copy>');
    const elsewhere = tempFolder();
    const server = await start(app, join(elsewhere, 'leave.db'), elsewhere);
    const health = await fetch(`${server.url}/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ ok: true, version: '9.9.9-<copy>' });
    await server.stop('SIGTERM');
  });

  // undefined leaves the field out of the file.
  it.each([undefined, '', 1])('does not start when the version is %j', (version) => {
    const app = copyBuiltApp(version);
    const elsewhere = tempFolder();
    const result = spawnSync(process.execPath, [join(app, 'dist', 'server.js')], {
      cwd: elsewhere,
      env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DATABASE_FILE: join(elsewhere, 'leave.db') },
      encoding: 'utf8',
      timeout: 20_000,
    });
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain('package.json has no "version" string');
  });
});
```

Run `npm test`. Expected: fails. The health check test and the first copied-app test get no `version`; the three "does not start" cases fail after about 20 seconds each, because the server starts and runs until the `spawnSync` timeout stops it (on Linux it then exits with status 0, not 1).

### Implementation

Create `src/version.ts`:

```ts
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
```

In `src/web/app.ts`, add the import:

```ts
import { VERSION } from '../version.js';
```

and change the health route to:

```ts
    case 'GET /health':
      return sendJson(res, 200, { ok: true, version: VERSION });
```

In `README.md`, change the `/health` row to:

```
| `GET /health` | `{"ok": true, "version": "0.1.0"}`, with the version from `package.json` |
```

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit message: `Report the app version in the health check (#13)`

## Task 2: show the version in a footer on every page

Files: `src/web/html.ts`, `test/app.test.ts`, `test/server.test.ts`.

### Failing tests first

In `test/app.test.ts`, add inside `describe('pages', ...)`:

```ts
  it.each([
    ['the request list', () => request('/'), 200],
    ['the new request form', () => request('/requests/new'), 200],
    ['the form with an error', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
  ] as const)('ends %s with the version footer', async (_name, load, status) => {
    const response = await load();
    expect(response.status).toBe(status);
    expect(await response.text()).toContain(`</main>\n<footer>Version ${version}</footer>\n</body>`);
  });
```

In `test/server.test.ts`, in `shows the version of its own package.json from any working directory`, add before `await server.stop('SIGTERM');`:

```ts
    const page = await (await fetch(`${server.url}/`)).text();
    expect(page).toContain('<footer>Version 9.9.9-&lt;copy&gt;</footer>');
```

Run `npm test`. Expected: fails, the three footer cases and the copied-app page assertion find no footer.

### Implementation

In `src/web/html.ts`, add the import:

```ts
import { VERSION } from '../version.js';
```

In `STYLES`, replace the `header, main` line and the `header` line with:

```css
  header, main, footer { max-width: 40rem; margin: 0 auto; padding: 0.75rem; }
  header { border-bottom: 1px solid #d9e0e6; }
  footer { border-top: 1px solid #d9e0e6; }
```

In the template of `page()`, add the footer between `</main>` and `</body>`:

```ts
</main>
<footer>Version ${escapeHtml(VERSION)}</footer>
</body>
```

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit message: `Show the app version in a page footer (#13)`
