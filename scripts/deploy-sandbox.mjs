#!/usr/bin/env node
// Sandbox deploy: build, copy into .sandbox-deploy/<env>/, start on a free port with a
// temporary database, check /health, then stop. Exit 0 only if the health check returned 200.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env.ZFORGE_ENVIRONMENT || 'staging';
if (!/^[A-Za-z0-9._-]{1,40}$/.test(env) || env === '.' || env === '..') {
  console.error(`invalid ZFORGE_ENVIRONMENT ${JSON.stringify(env)}: expected 1-40 of A-Z a-z 0-9 . _ -`);
  process.exit(2);
}

let child;
let scratch;
function stopServer() {
  if (child && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}
function removeScratch() {
  // Retries, because Windows holds the database until the server is gone.
  if (scratch) rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
process.on('exit', () => {
  stopServer();
  removeScratch();
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => process.exit(130));
}

function freePort() {
  return new Promise((res, rej) => {
    const server = createServer();
    server.once('error', rej);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => res(port));
    });
  });
}

// The build does not remove files whose source is gone.
rmSync(join(root, 'dist'), { recursive: true, force: true });

// One command string, so that npm is also found on Windows.
const build = spawnSync('npm run build', { cwd: root, stdio: 'inherit', shell: true });
if (build.status !== 0) {
  console.error('build failed');
  process.exit(1);
}

const target = join(root, '.sandbox-deploy', env);
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const name of ['dist', 'db', 'package.json']) {
  cpSync(join(root, name), join(target, name), { recursive: true });
}

const port = await freePort();
scratch = mkdtempSync(join(tmpdir(), 'leave-deploy-'));
child = spawn(process.execPath, ['dist/server.js'], {
  cwd: target,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATABASE_FILE: join(scratch, 'leave.db') },
  stdio: ['ignore', 'ignore', 'inherit'],
});
const closed = new Promise((res) => child.once('close', res));
let exited = false;
child.once('exit', () => (exited = true));

const deadline = Date.now() + 10_000;
let ok = false;
let last = 'no response';
while (Date.now() < deadline && !exited) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) });
    last = `status ${response.status}`;
    if (response.status === 200) {
      ok = true;
      break;
    }
  } catch (error) {
    last = error instanceof Error ? error.message : String(error);
  }
  await new Promise((res) => setTimeout(res, 200));
}

const exitedEarly = exited;
// Windows cannot remove the database while the server still has it open.
stopServer();
await closed;
removeScratch();

if (!ok) {
  console.error(`health check failed for ${env} on port ${port}: ${exitedEarly ? 'process exited early' : last}`);
  process.exit(1);
}
console.log(`deployed ${env} on port ${port}`);
