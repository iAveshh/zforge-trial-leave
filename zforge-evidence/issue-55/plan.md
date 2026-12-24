# Plan: add a favicon (issue-55, #55)

Spec: `zforge-evidence/issue-55/spec.md`. Tier: medium.

**Goal:** serve `/favicon.svg`, redirect `/favicon.ico` to it, and link it from every HTML page.

**Approach:** the icon is a string constant in a new `src/web/favicon.ts`. Two cases go into the route switch of `src/web/app.ts`, using the existing `send` and `redirect` helpers. `page()` in `src/web/html.ts` gets one `link` line. No new dependency, migration, configuration or build change.

**Commands:** only `npm test` and `npm run build` (run `npm ci` first if `node_modules` is missing).

**Tests:** all go in `test/app.test.ts`, which already starts the app on a free port and has the helpers `request` (does not follow redirects), `postForm`, `base`, `store`, `week` and `vi`.

| Acceptance criterion | Task |
|---|---|
| 1. `GET /favicon.svg` answers 200 with an SVG | 1 |
| 2. Every HTML page links to the icon | 3 |
| 3. `GET /favicon.ico` answers 303 to `/favicon.svg` | 2 |

## Task 1: Serve the icon at `/favicon.svg`

**Files:** create `src/web/favicon.ts`; modify `src/web/app.ts` and `test/app.test.ts`.

1. Write the failing test. Append to `test/app.test.ts`:

```ts
describe('favicon', () => {
  it('serves an SVG icon at /favicon.svg', async () => {
    const response = await request('/favicon.svg');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
    const svg = await response.text();
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" [\s\S]*<\/svg>\n$/);
    expect(svg).not.toMatch(/<script|<text|href|url\(/);
  });

  it('serves the icon without reading the database', async () => {
    const listPeople = vi.spyOn(store, 'listPeople');
    expect((await request('/favicon.svg', { headers: { cookie: 'act_as=2' } })).status).toBe(200);
    expect(listPeople).not.toHaveBeenCalled();
  });
});
```

2. Run `npm test`. Expected: the two new tests fail with status 404 instead of 200; all others pass.
3. Implement. Create `src/web/favicon.ts`:

```ts
/** The icon of the browser tab: a calendar page. Shapes only, so it needs no font and loads nothing. */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#0b5cad"/>
<rect x="6" y="8" width="20" height="18" rx="2" fill="#fff"/>
<rect x="6" y="12" width="20" height="2" fill="#0b5cad"/>
<rect x="11" y="17" width="10" height="5" fill="#0b5cad"/>
</svg>
`;
```

In `src/web/app.ts`, add the import after the `./csv.js` import:

```ts
import { FAVICON_SVG } from './favicon.js';
```

and add this case to the `switch`, just before `case 'GET /health':`:

```ts
    case 'GET /favicon.svg':
      return send(res, 200, 'image/svg+xml', FAVICON_SVG);
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: serve an SVG favicon (issue-55)`

## Task 2: Redirect `/favicon.ico` to the SVG

**Files:** modify `src/web/app.ts` and `test/app.test.ts`.

1. Write the failing tests. Add inside `describe('favicon', ...)`:

```ts
  it('redirects /favicon.ico to the SVG icon', async () => {
    const listPeople = vi.spyOn(store, 'listPeople');
    const response = await request('/favicon.ico', { headers: { cookie: 'act_as=2' } });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/favicon.svg');
    expect(listPeople).not.toHaveBeenCalled();
  });

  it('ends at the icon when the /favicon.ico redirect is followed', async () => {
    const response = await fetch(`${base}/favicon.ico`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
  });
```

2. Run `npm test`. Expected: the two new tests fail with status 404; all others pass.
3. Implement. In `src/web/app.ts`, add directly after the `GET /favicon.svg` case:

```ts
    case 'GET /favicon.ico':
      return redirect(res, '/favicon.svg');
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: redirect /favicon.ico to the SVG icon (issue-55)`

## Task 3: Link the icon from every HTML page

**Files:** modify `src/web/html.ts` and `test/app.test.ts`.

1. Write the failing test. Add inside `describe('favicon', ...)`:

```ts
  it('links the icon in the head of every HTML page, error pages included', async () => {
    const responses = await Promise.all([
      request('/'),
      request('/?page=2'),
      request('/?personId=abc'),
      request('/?personId=999'),
      request('/calendar'),
      request('/calendar?month=abc'),
      request('/requests/new'),
      postForm('/requests', { startDate: '', endDate: '' }),
      request('/people/1'),
      request('/people/999'),
    ]);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 400, 404, 200, 400, 200, 400, 200, 404]);
    for (const response of responses) {
      const head = /<head>([\s\S]*?)<\/head>/.exec(await response.text())?.[1];
      expect(head).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    }
  });
```

2. Run `npm test`. Expected: the new test fails because the head has no `link`; all others pass.
3. Implement. In `page()` in `src/web/html.ts`, add the line after the `<title>` line of the template:

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `feat: link the favicon from every page (issue-55)`

## Task 4: Add the routes to the README

**Files:** modify `README.md`. Documentation only, so there is no failing test.

1. In the table under "Pages and API", add these rows just before the `GET /health` row:

```markdown
| `GET /favicon.svg` | the icon of the browser tab, as SVG |
| `GET /favicon.ico` | redirects (303) to `/favicon.svg` |
```

2. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
3. Commit: `docs: list the favicon routes (issue-55)`
