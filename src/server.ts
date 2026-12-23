import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { openDatabase } from './db/open.js';
import { LeaveStore } from './db/store.js';
import { createApp } from './web/app.js';

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const databaseFile = process.env.DATABASE_FILE || 'data/leave.db';

const { db, applied } = openDatabase(databaseFile, fileURLToPath(new URL('../db/migrations', import.meta.url)));
for (const name of applied) console.log(`Applied migration ${name}`);

const server = createApp(new LeaveStore(db));
server.listen(port, host, () => {
  console.log(`Listening on http://${host}:${(server.address() as AddressInfo).port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(() => db.close());
    // Do not wait for ever on a slow client.
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
}
