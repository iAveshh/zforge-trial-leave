# Plan: add the type to the CSV export (issue-36, #36)

Goal: `leave.csv` gets a `Type` column after `Days`, holding the stored type of each request. Tier: medium. Spec: `zforge-evidence/issue-36/spec.md`.

Approach: `requestsCsv` in `src/web/csv.ts` is the only producer of the file, and `LeaveRequest` already carries `type`. No change to the route, store, database, pages or API. The only project commands used are `npm test` and `npm run build`; `npm ci` first if `node_modules` is missing.

## Task 1: the `Type` column (criteria 1, 2, 3, 4)

Files: `test/csv.test.ts`, `test/app.test.ts`, `src/web/csv.ts`.

### 1.1 Failing tests in `test/csv.test.ts`

Let the fixture take a type (default `holiday`, so existing calls stay as they are):

```ts
const request = (personName: string, status = 'pending', type: LeaveRequest['type'] = 'holiday'): LeaveRequest => ({
  type, dayPart: null,
  // the other fields stay unchanged
```

Update the expected header and row:

```ts
const HEADER = '\uFEFFName,First day,Last day,Days,Type,Status\r\n';
const REST = ',2027-01-04,2027-01-08,5,holiday,pending\r\n';
```

In `keeps %j in one field`, the expected row becomes:

```ts
      expect(parse(requestsCsv([request(name)]).slice(1))[1]).toEqual([
        name,
        '2027-01-04',
        '2027-01-08',
        '5',
        'holiday',
        'pending',
      ]);
```

In `quotes another column only when it needs it`, the expected text becomes:

```ts
      `${HEADER}"A",2027-01-04,2027-01-08,5,holiday,"on, ""hold"""\r\n`,
```

Add inside `describe('requestsCsv', ...)`:

```ts
  it.each(['holiday', 'sick', 'other'] as const)('writes the type %s after the days', (type) => {
    expect(requestsCsv([request('A', 'pending', type)])).toBe(`${HEADER}"A",2027-01-04,2027-01-08,5,${type},pending\r\n`);
  });
```

The empty-export test (`writes only the header row when there are no requests`) covers criterion 4 through `HEADER`.

### 1.2 Failing tests in `test/app.test.ts`, `describe('CSV export', ...)`

```ts
  const header = '\uFEFFName,First day,Last day,Days,Type,Status\r\n';
```

In `downloads all requests as leave.csv`, make Ben's request sick, so that the route is shown to pass the stored type and not a fixed word:

```ts
    store.addRequest({ personId: 2, startDate: '2027-02-01', endDate: '2027-02-02', type: 'sick' });
    store.addRequest({ personId: 1, ...week });
```

and expect:

```ts
    expect(await text(response)).toBe(
      `${header}"Asha Verma",2027-01-04,2027-01-08,5,holiday,pending\r\n"Ben Okafor",2027-02-01,2027-02-02,2,sick,pending\r\n`,
    );
```

`holds only the header row when nothing matches` covers criterion 4 on the route through `header`. The other two assertions on `/export.csv` in this file match only the start of a row and need no change.

### 1.3 Run and see them fail

`npm test`: fails in `test/csv.test.ts` and in the `CSV export` block of `test/app.test.ts`, because the output has no `Type` column. All other tests pass.

### 1.4 Implement in `src/web/csv.ts`

```ts
      ...[request.startDate, request.endDate, String(request.days), request.type, request.status].map(field),
```

```ts
  return `\uFEFF${['Name,First day,Last day,Days,Type,Status', ...rows].join('\r\n')}\r\n`;
```

### 1.5 Verify

`npm test`: passes. `npm run build`: passes.

Commit: `feat: add the type to the CSV export (issue-36)`

## Task 2: name the column in the README (criterion 5)

File: `README.md`, the paragraph starting "The export holds all requests".

This is documentation only, so there is no failing test first; the check is reading the paragraph against the header in `src/web/csv.ts`.

After the first sentence ("The export holds all requests, or those with at least one day in the period.") insert:

```markdown
Its columns are `Name`, `First day`, `Last day`, `Days`, `Type` and `Status`; `Type` is `holiday`, `sick` or `other`.
```

Verify: `npm test` passes and `npm run build` passes.

Commit: `docs: name the Type column of the export (issue-36)`

## Criteria coverage

| Criterion | Task | Shown by |
|---|---|---|
| 1. New header row | 1 | `HEADER` in `test/csv.test.ts`, `header` in `test/app.test.ts` |
| 2. The exact word per type | 1 | `writes the type %s after the days`; the sick row on the route |
| 3. Other columns unchanged | 1 | updated full-row expectations in both test files |
| 4. Empty export is the header only | 1 | the two header-only tests |
| 5. README | 2 | the README paragraph |
