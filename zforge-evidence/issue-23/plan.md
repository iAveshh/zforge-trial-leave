# Plan: Show the status as a coloured label (issue-23, #23)

Tier: medium. Spec: `zforge-evidence/issue-23/spec.md`.

Only the list page changes (`src/web/views.ts`, `src/web/html.ts`, `test/app.test.ts`). The person page, the calendar, the JSON API, the CSV export and the database stay as they are. No new dependency and no migration.

Project commands: `npm ci` (once, if `node_modules` is missing), `npm test`, `npm run build`.

## Task 1: Wrap the status word in a label (criteria 1, 4, 5)

Files: `test/app.test.ts`, `src/web/views.ts`.

### 1.1 Failing tests first

In `test/app.test.ts`, add this block just before `describe('escapeHtml', ...)`:

```ts
describe('status labels', () => {
  const label = (kind: string, word: string) => `<span class="status status-${kind}">${word}</span>`;
  const setStatus = (id: number, status: string) =>
    db.prepare('UPDATE leave_requests SET status = ? WHERE id = ?').run(status, id);

  it.each(['pending', 'approved', 'declined'])('labels a %s request with its own class', async (status) => {
    setStatus(store.addRequest({ personId: 2, ...week }).id, status);
    expect(await listPage('/')).toContain(`<td>${label(status, status)}</td>`);
  });

  it.each([
    ['cancelled', 'cancelled'],
    ['constructor', 'constructor'],
    ['Pending', 'Pending'],
    ['"><script>', '&quot;&gt;&lt;script&gt;'],
  ])('shows the unknown status %j, escaped, in the neutral label', async (status, shown) => {
    setStatus(store.addRequest({ personId: 2, ...week }).id, status);
    const html = await listPage('/');
    expect(html).toContain(`<td>${label('unknown', shown)}</td>`);
    expect(html).not.toContain('<script>');
  });

  it('keeps the buttons after the label in the same cell', async () => {
    const { id } = store.addRequest({ personId: 2, ...week });
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html).toContain(
      `<td>${label('pending', 'pending')}\n<form class="decide" method="post" action="/requests/${id}/decision">`,
    );
    expect(html).toMatch(/>Approve<\/button><button [^>]*>Decline<\/button><\/form><\/td>/);
  });
});
```

In the same file, update the existing list-page assertions that expect the bare word in the cell:

- "shows in the last column the UTC date each request was made": `'<td><span class="status status-pending">pending</span></td>\n<td><span class="date">2026-11-30</span></td>\n</tr>'`
- "page decisions", "sets %s and goes to the list": ``toContain(`<td><span class="status status-${decision}">${decision}</span></td>`)``
- "shows an employee no button": `toContain('<td><span class="status status-pending">pending</span></td>')`
- "shows no button for an answered request": `toContain('<td><span class="status status-approved">approved</span></td>')`

Do not change `'<td>5</td>\n<td>pending</td>'` in the "person page" block: that is the person page, which gets no label (non-goal).

Run `npm test`. Expected: fails, in the new "status labels" tests and the updated assertions only.

### 1.2 Implementation

In `src/web/views.ts`, add above `function decisionForm`:

```ts
/** The statuses with their own colour. Only these, and "unknown", ever reach the class attribute. */
const KNOWN_STATUSES = ['pending', 'approved', 'declined'];

function statusLabel(status: string): string {
  const kind = KNOWN_STATUSES.includes(status) ? status : 'unknown';
  return `<span class="status status-${kind}">${escapeHtml(status)}</span>`;
}
```

In `requestListPage`, replace the status cell with:

```ts
<td>${statusLabel(request.status)}${canAnswer(request) ? decisionForm(request) : ''}</td>
```

Leave `personPage` unchanged.

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `feat: wrap the status on the list page in a label (#23)`

## Task 2: Colour the labels (criteria 2, 3)

Files: `test/app.test.ts`, `src/web/html.ts`.

### 2.1 Failing tests first

In `test/app.test.ts`, add inside `describe('status labels', ...)`:

```ts
  /** The text and background colour of each label, read from the served styles. */
  const colours = async () => {
    const html = await listPage('/');
    return ['pending', 'approved', 'declined', 'unknown'].map((kind) => {
      const rule = new RegExp(`\\.status-${kind} \\{ color: (#[0-9a-f]{6}); background: (#[0-9a-f]{6}); \\}`).exec(html);
      expect(rule, kind).not.toBeNull();
      return { kind, text: rule![1]!, background: rule![2]! };
    });
  };

  /** WCAG relative luminance of a #rrggbb colour. */
  const luminance = (colour: string) => {
    const [red, green, blue] = [1, 3, 5].map((at) => {
      const part = parseInt(colour.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };

  it('gives each label its own text and background colour', async () => {
    const all = await colours();
    expect(new Set(all.map((colour) => colour.text)).size).toBe(4);
    expect(new Set(all.map((colour) => colour.background)).size).toBe(4);
  });

  it('keeps every label at a contrast of at least 4.5 to 1', async () => {
    for (const { kind, text, background } of await colours()) {
      const [dark, light] = [luminance(text), luminance(background)].sort((a, b) => a - b);
      expect((light! + 0.05) / (dark! + 0.05), kind).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps a known label in one piece and lets an unknown one wrap', async () => {
    const html = await listPage('/');
    expect(html).toContain('.status { display: inline-block; padding: 0 0.3em; border-radius: 0.4em; overflow-wrap: anywhere; }');
    expect(html).toContain('.status-pending, .status-approved, .status-declined { white-space: nowrap; }');
  });
```

Run `npm test`. Expected: the three new tests fail, the rest pass.

### 2.2 Implementation

In `src/web/html.ts`, add to `STYLES` after the `.you` line and before the `@media (max-width: 30rem)` block:

```css
  .status { display: inline-block; padding: 0 0.3em; border-radius: 0.4em; overflow-wrap: anywhere; }
  .status-pending, .status-approved, .status-declined { white-space: nowrap; }
  .status-pending { color: #7a4d00; background: #fdf0c8; }
  .status-approved { color: #14532d; background: #dcfce7; }
  .status-declined { color: #8a1c13; background: #fde2e0; }
  .status-unknown { color: #364152; background: #e4e7eb; }
```

Run `npm test`. Expected: all pass. Run `npm run build`. Expected: passes.

Commit: `feat: give each status label its own colour (#23)`

## Acceptance criteria map

| Criterion | Task |
|---|---|
| 1. Label with the class for the status | 1 |
| 2. Four different text and background colours | 2 |
| 3. Contrast at least 4.5 to 1 | 2 |
| 4. Unknown status, escaped, neutral label | 1 |
| 5. Buttons after the label in the same cell | 1 |

## Review note

The spec's 375 pixel check is read from the CSS at review: the label adds only 0.3em of padding on each side, a known word is a single word already, and an unknown value can wrap.
