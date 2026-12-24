import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { countLeaveDays } from '../leave/days.js';
import { checkRequest, type DayPart, DecisionError, type LeaveType, ValidationError } from '../leave/rules.js';
import { newestApplied } from './migrate.js';

export interface Person {
  id: number;
  name: string;
  role: 'employee' | 'manager';
  allowanceDays: number;
  team: string;
}

export interface LeaveRequest {
  id: number;
  personId: number;
  personName: string;
  startDate: string;
  endDate: string;
  type: LeaveType;
  dayPart: DayPart | null;
  note: string | null;
  status: string;
  createdAt: string;
  /** 0.5 for half a day, otherwise the Monday to Friday count. */
  days: number;
}

const SELECT_PEOPLE = 'SELECT id, name, role, team, allowance_days FROM people';

const SELECT_REQUESTS = `
  SELECT r.id, r.person_id, p.name, r.start_date, r.end_date, r.type, r.day_part, r.note, r.status, r.created_at
  FROM leave_requests r JOIN people p ON p.id = r.person_id`;

function toPerson(row: Record<string, SQLOutputValue>): Person {
  return {
    id: Number(row.id),
    name: String(row.name),
    role: row.role as Person['role'],
    team: String(row.team),
    allowanceDays: Number(row.allowance_days),
  };
}

function toRequest(row: Record<string, SQLOutputValue>): LeaveRequest {
  const startDate = String(row.start_date);
  const endDate = String(row.end_date);
  const dayPart = row.day_part as DayPart | null;
  return {
    id: Number(row.id),
    personId: Number(row.person_id),
    personName: String(row.name),
    startDate,
    endDate,
    type: row.type as LeaveType,
    dayPart,
    note: row.note === null ? null : String(row.note),
    status: String(row.status),
    createdAt: String(row.created_at),
    days: dayPart === null ? countLeaveDays(startDate, endDate) : 0.5,
  };
}

function checkActorId(actorId: unknown): asserts actorId is number {
  if (typeof actorId !== 'number' || !Number.isSafeInteger(actorId) || actorId < 1) {
    throw new DecisionError(400, 'actorId must be a positive whole number');
  }
}

export class LeaveStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** The number of the newest migration recorded in the database, or 0 when none is. */
  schemaVersion(): number {
    return newestApplied(this.db);
  }

  listPeople(): Person[] {
    return this.db.prepare(`${SELECT_PEOPLE} ORDER BY id`).all().map(toPerson);
  }

  getPerson(id: number): Person | undefined {
    const row = this.db.prepare(`${SELECT_PEOPLE} WHERE id = ?`).get(id);
    return row && toPerson(row);
  }

  getRequest(id: number): LeaveRequest | undefined {
    const row = this.db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`).get(id);
    return row && toRequest(row);
  }

  addRequest(input: unknown): LeaveRequest {
    const { personId, startDate, endDate, type, dayPart, note } = checkRequest(input, this.now());
    if (!this.getPerson(personId)) throw new ValidationError(`No person has the id ${personId}`);
    // Periods include both ends, so they share a calendar day when each starts no later than the other ends.
    // Two half days with different parts do not conflict. A comparison with NULL is not true, so whole days are named.
    const other = this.db
      .prepare(
        `SELECT start_date, end_date FROM leave_requests
         WHERE person_id = ? AND status NOT IN ('declined', 'cancelled') AND start_date <= ? AND end_date >= ?
           AND (? IS NULL OR day_part IS NULL OR day_part = ?)
         ORDER BY start_date, id LIMIT 1`,
      )
      .get(personId, endDate, startDate, dayPart, dayPart);
    if (other) {
      throw new ValidationError(
        `This person already has a request from ${other.start_date} to ${other.end_date} that shares a day with this one`,
      );
    }
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO leave_requests (person_id, start_date, end_date, type, day_part, note) VALUES (?, ?, ?, ?, ?, ?)')
      .run(personId, startDate, endDate, type, dayPart, note);
    return this.getRequest(Number(lastInsertRowid))!;
  }

  /** `from` and `to` keep the requests that have at least one calendar day on that side of the date. */
  listRequests(filter: { personId?: number; team?: string; from?: string; to?: string } = {}): LeaveRequest[] {
    const conditions: string[] = [];
    const values: (number | string)[] = [];
    const add = (condition: string, value: number | string | undefined) => {
      if (value === undefined) return;
      conditions.push(condition);
      values.push(value);
    };
    add('r.person_id = ?', filter.personId);
    add('p.team = ?', filter.team);
    add('r.end_date >= ?', filter.from);
    add('r.start_date <= ?', filter.to);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(`${SELECT_REQUESTS} ${where} ORDER BY r.start_date, r.id`)
      .all(...values)
      .map(toRequest);
  }

  /** The requests, cancelled ones left out, with at least one date from first to last, both included. */
  listRequestsBetween(first: string, last: string): LeaveRequest[] {
    return this.db
      .prepare(
        `${SELECT_REQUESTS} WHERE r.status <> 'cancelled' AND r.start_date <= ? AND r.end_date >= ? ORDER BY r.start_date, r.id`,
      )
      .all(last, first)
      .map(toRequest);
  }

  /** Approves or declines a pending request. All the rules for answering are here. */
  answerRequest(requestId: number, decision: unknown, actorId: unknown): LeaveRequest {
    if (decision !== 'approved' && decision !== 'declined') {
      throw new DecisionError(400, 'The decision must be approved or declined');
    }
    checkActorId(actorId);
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

  /** Cancels a person's own pending request. All the rules for cancelling are here. */
  cancelRequest(requestId: number, actorId: unknown): LeaveRequest {
    checkActorId(actorId);
    const found = this.getRequest(requestId);
    if (!found) throw new DecisionError(404, 'No such request');
    if (found.personId !== actorId) throw new DecisionError(403, 'You can only cancel your own request');
    const { changes } = this.db
      .prepare("UPDATE leave_requests SET status = 'cancelled' WHERE id = ? AND status = 'pending'")
      .run(requestId);
    if (Number(changes) === 0) throw new DecisionError(409, 'Only a pending request can be cancelled');
    return this.getRequest(requestId)!;
  }
}
