// The built app as its own process. Each test works on a copy of the project,
// so the repository's dist/ and .sandbox-deploy/ are never touched.
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, onTestFinished } from 'vitest';
import { tempFolder } from './helpers.js';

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

/** Starts the built server and waits until it says where it listens. */
async function start(project: string, databaseFile: string) {
  const child: ChildProcess = spawn(process.execPath, ['dist/server.js'], {
    cwd: project,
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
