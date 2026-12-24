# Plan: send security headers with every page (issue-21, #21)

Spec: `zforge-evidence/issue-21/spec.md`. Tier: high.

**Goal:** every `text/html` response carries a Content-Security-Policy that allows only the app's own style sheet and no scripts, plus `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy`.

**Architecture:** all HTML already goes through `sendHtml` in `src/web/app.ts`, so the headers are added there. `src/web/html.ts` exports the style hash, computed from the `STYLES` constant that `page()` puts in the page. No new dependency (`node:crypto` is built in).

**Constraints:**

- Do not change what `page()` returns, the `STYLES` text or `src/web/views.ts`.
- Do not change the assertions of existing tests; only add tests.
- JSON, plain-text and redirect responses get no new headers.
- Commands: `npm test` and `npm run build` only (`npm ci` if dependencies are missing).

## Task 1: the three fixed headers

Files: modify `test/app.test.ts` and `src/web/app.ts`.

1. Failing test. In `test/app.test.ts`, add this block directly before `describe('API', ...)`:

```ts
const htmlResponses: [string, () => Promise<Response>, number][] = [
  ['GET /', () => request('/'), 200],
  ['GET /requests/new', () => request('/requests/new'), 200],
  ['a rejected POST /requests', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
];

describe('security headers', () => {
  it.each(htmlResponses)('are sent with %s', async (_name, get, status) => {
    const response = await get();
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('same-origin');
  });

  it.each(['/api/people', '/health', '/nothing'])('are not added to %s', async (path) => {
    const response = await request(path);
    for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) {
      expect(response.headers.get(name)).toBeNull();
    }
  });

  it('are not added to a redirect', async () => {
    const response = await postForm('/act-as', { personId: '2' });
    expect(response.status).toBe(303);
    for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) {
      expect(response.headers.get(name)).toBeNull();
    }
  });
});
```

2. Run `npm test`. Expected: the three "are sent with" cases fail (`x-content-type-options` is `null`); everything else passes.
3. Implementation. In `src/web/app.ts`, replace `send` and `sendHtml` with:

```ts
/** Sent with every HTML page, and only with those. */
const HTML_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
};

function send(
  res: ServerResponse,
  status: number,
  type: string,
  body: string,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, ...headers });
  res.end(body);
}

const sendHtml = (res: ServerResponse, status: number, html: string) =>
  send(res, status, 'text/html', html, HTML_HEADERS);
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `Send nosniff, frame and referrer headers with every page (issue-21)`

Acceptance criteria: 1.

## Task 2: the Content-Security-Policy

Files: modify `test/app.test.ts`, `src/web/html.ts` and `src/web/app.ts`.

1. Failing test. In `test/app.test.ts`, add this import as the first line:

```ts
import { createHash } from 'node:crypto';
```

Add this helper directly after the `htmlResponses` constant:

```ts
/** The policy as a map from each directive to its sources. */
const directives = (policy: string) =>
  new Map(
    policy.split(';').map((part) => {
      const [name = '', ...sources] = part.trim().split(/\s+/);
      return [name, sources] as [string, string[]];
    }),
  );
```

Add this case inside `describe('security headers', ...)`:

```ts
  it.each(htmlResponses)('allow only its own styles and no script on %s', async (_name, get) => {
    const response = await get();
    const header = response.headers.get('content-security-policy') ?? '';
    const policy = directives(header);
    expect(policy.get('default-src')).toEqual(["'none'"]);
    expect([...policy.keys()].filter((name) => name.startsWith('script-src'))).toEqual([]);
    expect(header).not.toContain("'unsafe-inline'");
    expect(header).not.toContain("'unsafe-eval'");
    expect(policy.get('form-action')).toEqual(["'self'"]);
    expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'none'"]);

    // The hash is worked out from the page as received, not from the constant in html.ts.
    const html = await response.text();
    expect(html.match(/<style/g)).toHaveLength(1);
    const styles = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    expect(styles).not.toBe('');
    const hash = createHash('sha256').update(styles, 'utf8').digest('base64');
    expect(policy.get('style-src')).toEqual([`'sha256-${hash}'`]);
  });
```

2. Run `npm test`. Expected: the three "allow only its own styles" cases fail on `default-src` (`undefined`); everything else passes.
3. Implementation.

In `src/web/html.ts`, add as the first line:

```ts
import { createHash } from 'node:crypto';
```

and directly after the `STYLES` constant:

```ts
/** The policy source that allows the style element of a page, and no other style. */
export const STYLES_SOURCE = `'sha256-${createHash('sha256').update(STYLES).digest('base64')}'`;
```

In `src/web/app.ts`, add the import next to the other local imports:

```ts
import { STYLES_SOURCE } from './html.js';
```

and replace `HTML_HEADERS` with:

```ts
/** No scripts or other resources, only the page's own styles, and forms that post to this app. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `style-src ${STYLES_SOURCE}`,
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

/** Sent with every HTML page, and only with those. */
const HTML_HEADERS = {
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
};
```

4. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
5. Commit: `Add a Content-Security-Policy to every page (issue-21)`

Acceptance criteria: 2, 3, 4.

## Task 3: README note and final checks

Files: modify `README.md`. No test: documentation only.

1. In `README.md`, under "Pages and API", add this paragraph after the paragraph that starts "A request counts Monday to Friday":

```markdown
Every HTML page is sent with a Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: same-origin`. The policy allows no scripts and only the style sheet in `src/web/html.ts`, by its hash. A page that needs a script, image, font or `style` attribute needs the policy in `src/web/app.ts` widened.
```

2. Run `npm test`. Expected: all tests pass. Run `npm run build`. Expected: passes.
3. Check criterion 5: `src/web/views.ts` is not changed, the only changes in `src/web/html.ts` are the import and `STYLES_SOURCE`, and the only changes in `test/app.test.ts` are additions.
4. Commit: `Document the security headers (issue-21)`

Acceptance criteria: 5.

## Browser check (criterion 6)

The test commands cannot show that the pages look as before, that the browser reports no policy violation for the styles, or that both forms still submit. The build and verify evidence reports criterion 6 as **not verified**. It is for the AI review (browser) or the human reviewer:

1. Open `/` and `/requests/new`: the styles apply and the console shows no violation for them (a blocked favicon request is expected).
2. Switch person with the header form: it goes to `/` with that person selected.
3. Send a valid request: it goes to `/` and the request is listed.
4. Send one with the last day before the first: the styled error is shown.

## Criteria map

| Criterion | Where |
|---|---|
| 1 | Task 1 |
| 2 | Task 2 |
| 3 | Task 2 |
| 4 | Task 2 |
| 5 | Constraints, Task 3 step 3 |
| 6 | Browser check |
