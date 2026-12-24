import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { countLeaveDays } from '../leave/days.js';
import { checkRequest, ValidationError } from '../leave/rules.js';

export interface Person {
  id: number;
  name: string;
  role: 'employee' | 'manager';
}

export interface LeaveRequest {
  id: number;
  personId: number;
  personName: string;
  startDate: string;
  endDate: string;
  status: string;
  createdAt: string;
  days: number;
}

const SELECT_REQUESTS = `
  SELECT r.id, r.person_id, p.name, r.start_date, r.end_date, r.status, r.created_at
  FROM leave_requests r JOIN people p ON p.id = r.person_id`;

function toPerson(row: Record<string, SQLOutputValue>): Person {
  return { id: Number(row.id), name: String(row.name), role: row.role as Person['role'] };
}

function toRequest(row: Record<string, SQLOutputValue>): LeaveRequest {
  const startDate = String(row.start_date);
  const endDate = String(row.end_date);
  return {
    id: Number(row.id),
    personId: Number(row.person_id),
    personName: String(row.name),
    startDate,
    endDate,
    status: String(row.status),
    createdAt: String(row.created_at),
    days: countLeaveDays(startDate, endDate),
  };
}

export class LeaveStore {
  constructor(private readonly db: DatabaseSync) {}

  listPeople(): Person[] {
    return this.db.prepare('SELECT id, name, role FROM people ORDER BY id').all().map(toPerson);
  }

  getPerson(id: number): Person | undefined {
    const row = this.db.prepare('SELECT id, name, role FROM people WHERE id = ?').get(id);
    return row && toPerson(row);
  }

  addRequest(input: unknown): LeaveRequest {
    const { personId, startDate, endDate } = checkRequest(input);
    if (!this.getPerson(personId)) throw new ValidationError(`No person has the id ${personId}`);
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (?, ?, ?)')
      .run(personId, startDate, endDate);
    return toRequest(this.db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`).get(lastInsertRowid)!);
  }

  /** `from` and `to` keep the requests that have at least one calendar day on that side of the date. */
  listRequests(filter: { personId?: number; from?: string; to?: string } = {}): LeaveRequest[] {
    const conditions: string[] = [];
    const values: (number | string)[] = [];
    const add = (condition: string, value: number | string | undefined) => {
      if (value === undefined) return;
      conditions.push(condition);
      values.push(value);
    };
    add('r.person_id = ?', filter.personId);
    add('r.end_date >= ?', filter.from);
    add('r.start_date <= ?', filter.to);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(`${SELECT_REQUESTS} ${where} ORDER BY r.start_date, r.id`)
      .all(...values)
      .map(toRequest);
  }
}
