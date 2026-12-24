// The built app as its own process. Each test works on a copy of the project,
// so the repository's dist/ and .sandbox-deploy/ are never touched.
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { newestMigration, tempFolder } from './helpers.js';

const root = fileURLToPath(new URL('..', import.meta.url));

function copyProject(): string {
  const copy = tempFolder();
  for (const name of ['package.json', 'tsconfig.json', 'tsconfig.build.json', 'src', 'db', 'scripts']) {
    cpSync(join(root, name), join(copy, name), { recursive: true });
  }
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'), 'junction');
  return copy;
}

function deploy(project: string, environment?: string) {
  const env = { ...process.env, ZFORGE_ENVIRONMENT: environment ?? '' };
  return spawnSync(process.execPath, ['scripts/deploy-sandbox.mjs'], { cwd: project, env, encoding: 'utf8' });
}

// Loaded into the server before it starts: the fixed dates the tests post must not age with the real clock.
const fixedClock = `
  const Real = Date;
  const now = Real.parse('2027-01-04T12:00:00Z');
  globalThis.Date = class extends Real {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }
    static now() {
      return now;
    }
  };
`;

/** Starts the built server and waits until it says where it listens. */
async function start(project: string, databaseFile: string, cwd = project) {
  const clock = join(tempFolder({ 'clock.mjs': fixedClock }), 'clock.mjs');
  const args = ['--import', pathToFileURL(clock).href, join(project, 'dist', 'server.js')];
  const child: ChildProcess = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DATABASE_FILE: databaseFile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  onTestFinished(() => void child.kill('SIGKILL'));
  let output = '';
  let errors = '';
  child.stderr!.on('data', (chunk) => (errors += chunk));
  const url = await new Promise<string>((resolve, reject) => {
    child.stdout!.on('data', (chunk) => {
      output += chunk;
      const found = /Listening on (\S+)/.exec(output);
      if (found) resolve(found[1]!);
    });
    child.once('exit', () => reject(new Error(`server stopped: ${errors}`)));
  });
  const stop = (signal: NodeJS.Signals) =>
    new Promise<number | null>((resolve) => {
      child.once('exit', resolve);
      child.kill(signal);
    });
  return { url, stop, output: () => output };
}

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
    expect(await health.json()).toEqual({ ok: true, version: '9.9.9-<copy>', schema: newestMigration });
    const page = await (await fetch(`${server.url}/`)).text();
    expect(page).toContain('<footer>Version 9.9.9-&lt;copy&gt;</footer>');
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

describe('server', { timeout: 60_000 }, () => {
  it.each(['SIGTERM', 'SIGINT'] as const)('keeps requests over a stop with %s', async (signal) => {
    const project = copyProject();
    expect(spawnSync('npm run build', { cwd: project, shell: true }).status).toBe(0);
    const databaseFile = join(tempFolder(), 'new', 'folder', 'leave.db');

    const first = await start(project, databaseFile);
    expect(first.output()).toContain('Applied migration 001_first.sql');
    const added = await fetch(`${first.url}/api/requests`, {
      method: 'POST',
      body: JSON.stringify({ personId: 1, startDate: '2027-01-04', endDate: '2027-01-08' }),
    });
    expect(added.status).toBe(201);
    await vi.waitFor(() => expect(first.output()).toMatch(/2027-01-04T12:00:00\.000Z POST \/api\/requests 201 \d+ms\n/));
    const code = await first.stop(signal);
    // Windows ends a process at once on kill, so there is no clean exit to see there.
    if (process.platform !== 'win32') expect(code).toBe(0);

    const second = await start(project, databaseFile);
    expect(second.output()).not.toContain('Applied migration');
    expect(await (await fetch(`${second.url}/api/requests`)).json()).toEqual([await added.json()]);
    await second.stop(signal);
  });
});

describe('sandbox deploy', { timeout: 60_000 }, () => {
  it('exits 0 when the app answers its health check', () => {
    const project = copyProject();
    const result = deploy(project);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('deployed staging');
    for (const name of ['dist/server.js', 'db/migrations/001_first.sql', 'package.json']) {
      expect(existsSync(join(project, '.sandbox-deploy', 'staging', name))).toBe(true);
    }
    expect(existsSync(join(project, '.sandbox-deploy', 'staging', 'data'))).toBe(false);
  });

  it('copies no file left over from an earlier build', () => {
    const project = copyProject();
    mkdirSync(join(project, 'dist'));
    writeFileSync(join(project, 'dist', 'stale.js'), '');
    const result = deploy(project);
    expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(project, '.sandbox-deploy', 'staging', 'dist', 'stale.js'))).toBe(false);
  });

  // Windows has no signals to send to another process.
  it.skipIf(process.platform === 'win32').each(['SIGTERM', 'SIGINT', 'SIGHUP'] as const)(
    'stops the server and removes the scratch folder on %s',
    async (signal) => {
      const project = copyProject();
      const marker = join(tempFolder(), 'started.json');
      // A server that says it started and never answers, so the deploy is still waiting.
      writeFileSync(
        join(project, 'src', 'server.ts'),
        `import { renameSync, writeFileSync } from 'node:fs';
        writeFileSync(process.env.MARKER + '.tmp', JSON.stringify({ pid: process.pid, file: process.env.DATABASE_FILE }));
        renameSync(process.env.MARKER + '.tmp', process.env.MARKER!);
        setInterval(() => {}, 1000);`,
      );
      const child = spawn(process.execPath, ['scripts/deploy-sandbox.mjs'], {
        cwd: project,
        env: { ...process.env, ZFORGE_ENVIRONMENT: '', MARKER: marker },
        stdio: 'ignore',
      });
      onTestFinished(() => void child.kill('SIGKILL'));
      const exited = new Promise((resolve) => child.once('exit', resolve));
      await vi.waitUntil(() => existsSync(marker), { timeout: 30_000 });
      const server = JSON.parse(readFileSync(marker, 'utf8'));
      const running = () => {
        try {
          return process.kill(server.pid, 0);
        } catch {
          return false;
        }
      };
      onTestFinished(() => {
        if (running()) process.kill(server.pid, 'SIGKILL');
        rmSync(dirname(server.file), { recursive: true, force: true });
      });

      child.kill(signal);
      await exited;
      expect(existsSync(dirname(server.file))).toBe(false);
      // A dead process still answers until its new parent collects it, which can take a while.
      await vi.waitUntil(() => !running(), { timeout: 10_000 });
    },
  );

  it('exits with an error when the app cannot start', () => {
    const project = copyProject();
    writeFileSync(join(project, 'db', 'migrations', '001_again.sql'), '');
    const result = deploy(project, 'qa-1');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Two migrations have the number 001');
    expect(result.stderr).toContain('health check failed for qa-1');
  });

  it.each(['..', '.', 'a/b', 'x'.repeat(41)])('refuses the environment name %j', (name) => {
    const result = deploy(copyProject(), name);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('invalid ZFORGE_ENVIRONMENT');
  });
});
