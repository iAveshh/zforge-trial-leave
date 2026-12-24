import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { countLeaveDays } from '../leave/days.js';
import { checkRequest, DecisionError, ValidationError } from '../leave/rules.js';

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

  listRequests(filter: { personId?: number } = {}): LeaveRequest[] {
    const order = 'ORDER BY r.start_date, r.id';
    const rows =
      filter.personId === undefined
        ? this.db.prepare(`${SELECT_REQUESTS} ${order}`).all()
        : this.db.prepare(`${SELECT_REQUESTS} WHERE r.person_id = ? ${order}`).all(filter.personId);
    return rows.map(toRequest);
  }

  /** Approves or declines a pending request. All the rules for answering are here. */
  answerRequest(requestId: number, decision: unknown, actorId: unknown): LeaveRequest {
    if (decision !== 'approved' && decision !== 'declined') {
      throw new DecisionError(400, 'The decision must be approved or declined');
    }
    if (typeof actorId !== 'number' || !Number.isSafeInteger(actorId) || actorId < 1) {
      throw new DecisionError(400, 'actorId must be a positive whole number');
    }
    if (this.getPerson(actorId)?.role !== 'manager') {
      throw new DecisionError(403, 'Only a manager can answer a request');
    }
    const find = this.db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`);
    const row = find.get(requestId);
    if (!row) throw new DecisionError(404, 'No such request');
    if (Number(row.person_id) === actorId) {
      throw new DecisionError(403, 'You cannot answer your own request');
    }
    const { changes } = this.db
      .prepare("UPDATE leave_requests SET status = ? WHERE id = ? AND status = 'pending'")
      .run(decision, requestId);
    if (Number(changes) === 0) throw new DecisionError(409, 'The request is already answered');
    return toRequest(find.get(requestId)!);
  }
}
