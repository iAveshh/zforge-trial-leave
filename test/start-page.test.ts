import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../src/db/open.js';
import { LeaveStore } from '../src/db/store.js';
import { countLeaveDays } from '../src/leave/days.js';
import { createApp } from '../src/web/app.js';
import { PAGE_SIZE } from '../src/web/views.js';
import { countStatements } from './count-statements.js';
import { migrations } from './helpers.js';

// The real function, wrapped so that its calls can be counted.
vi.mock('../src/leave/days.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/leave/days.js')>();
  return { ...actual, countLeaveDays: vi.fn(actual.countLeaveDays) };
});

/** Short requests spread over five people, in one transaction. */
function insertRequests(db: DatabaseSync, size: number): void {
  db.exec('BEGIN');
  const insert = db.prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (?, ?, ?)');
  for (let i = 0; i < size; i += 1) insert.run((i % 5) + 1, '2027-01-04', '2027-01-05');
  db.exec('COMMIT');
}

/** Calls GET / once on a new database holding `size` requests, and reports what that one call did. */
async function visitStartPage(size: number) {
  const { db } = openDatabase(':memory:', migrations);
  const executed = countStatements(db);
  insertRequests(db, size);
  const server = createApp(new LeaveStore(db));
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    executed.length = 0;
    vi.mocked(countLeaveDays).mockClear();
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    const html = await response.text();
    return {
      status: response.status,
      html,
      statements: [...executed],
      dayCounts: vi.mocked(countLeaveDays).mock.calls.length,
    };
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
}

const readsRequests = (sql: string) => /\bleave_requests\b/.test(sql);

describe('the start page', () => {
  it('runs as many statements for 5,000 requests as for none, one of them reading the requests', async () => {
    const counts: number[] = [];
    for (const size of [0, 1, 5000]) {
      const { status, statements } = await visitStartPage(size);
      expect(status).toBe(200);
      expect(statements.filter(readsRequests)).toHaveLength(1);
      counts.push(statements.length);
    }
    expect(counts).toEqual([counts[0], counts[0], counts[0]]);
  }, 30_000); // room for a slow runner; the test makes no claim about time

  it('counts the days of each request once and shows one page of rows', async () => {
    const { status, html, dayCounts } = await visitStartPage(5000);
    expect(status).toBe(200);
    expect(dayCounts).toBe(5000);
    const rows = html.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
    expect(rows.match(/<tr>/g)).toHaveLength(PAGE_SIZE);
  });
});
