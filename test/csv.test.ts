import { describe, expect, it } from 'vitest';
import type { LeaveRequest } from '../src/db/store.js';
import { requestsCsv } from '../src/web/csv.js';

const request = (personName: string, status = 'pending', type: LeaveRequest['type'] = 'holiday'): LeaveRequest => ({
  type, dayPart: null,
  note: null,
  id: 1,
  personId: 1,
  personName,
  startDate: '2027-01-04',
  endDate: '2027-01-08',
  status,
  createdAt: '2027-01-01T00:00:00Z',
  days: 5,
});

const HEADER = '\uFEFFName,First day,Last day,Days,Type,Status\r\n';
const REST = ',2027-01-04,2027-01-08,5,holiday,pending\r\n';

/** A small CSV reader: quoted fields, doubled quotes, CRLF between rows. */
function parse(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
    row.push(quoted === undefined ? plain! : quoted.replaceAll('""', '"'));
    if (end === '\r\n') {
      rows.push(row);
      row = [];
    }
  }
  return rows;
}

describe('requestsCsv', () => {
  it('writes only the header row when there are no requests', () => {
    expect(requestsCsv([])).toBe(HEADER);
  });

  it('writes one row per request in the order given', () => {
    expect(requestsCsv([request('Ben Okafor'), request('Asha Verma')])).toBe(
      `${HEADER}"Ben Okafor"${REST}"Asha Verma"${REST}`,
    );
  });

  it.each(['Okafor, Ben', 'Ben "BJ" Okafor', 'Ben\nOkafor', 'Ben\r\nOkafor', 'Ben; Okafor'])(
    'keeps %j in one field',
    (name) => {
      expect(parse(requestsCsv([request(name)]).slice(1))[1]).toEqual([
        name,
        '2027-01-04',
        '2027-01-08',
        '5',
        'holiday',
        'pending',
      ]);
    },
  );

  it.each(['=1+1', '+1', '-1', '@sum', '\tx', '\rx', '\nx'])('puts a quote in front of %j', (name) => {
    expect(requestsCsv([request(name)])).toBe(`${HEADER}"'${name}"${REST}`);
  });

  it('leaves a sign inside a name alone', () => {
    expect(requestsCsv([request('Anne-Marie')])).toBe(`${HEADER}"Anne-Marie"${REST}`);
  });

  it('quotes another column only when it needs it', () => {
    expect(requestsCsv([request('A', 'on, "hold"')])).toBe(
      `${HEADER}"A",2027-01-04,2027-01-08,5,holiday,"on, ""hold"""\r\n`,
    );
  });

  it.each(['holiday', 'sick', 'other'] as const)('writes the type %s after the days', (type) => {
    expect(requestsCsv([request('A', 'pending', type)])).toBe(`${HEADER}"A",2027-01-04,2027-01-08,5,${type},pending\r\n`);
  });
});
