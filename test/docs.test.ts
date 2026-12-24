import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('documentation of the leave type', () => {
  it('describes the request field, the response field and the error in docs/api.md', () => {
    const api = read('docs/api.md');
    expect(api).toContain('| `type` | string | `holiday`, `sick` or `other` |');
    expect(api).toContain('| `type` | string | no |');
    const error = api.indexOf('| 400 | `Type must be holiday, sick or other` |');
    expect(error).toBeGreaterThan(api.indexOf('| 400 | `The period has no working day` |'));
    expect(error).toBeLessThan(api.indexOf('| 400 | `No person has the id <personId>` |'));
  });

  it('mentions the optional type in the README', () => {
    const readme = read('README.md');
    expect(readme).toContain('optional `type`');
    expect(readme).toContain('003_add_reason.sql');
  });
});
