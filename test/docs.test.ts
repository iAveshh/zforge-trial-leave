import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const readFile = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('documentation of the leave type', () => {
  it('describes the request field, the response field and the error in docs/api.md', () => {
    const api = readFile('docs/api.md');
    expect(api).toContain('| `type` | string | `holiday`, `sick` or `other` |');
    expect(api).toContain('| `type` | string | no |');
    const error = api.indexOf('| 400 | `Type must be holiday, sick or other` |');
    expect(error).toBeGreaterThan(api.indexOf('| 400 | `The period has no working day` |'));
    expect(error).toBeLessThan(api.indexOf('| 400 | `No person has the id <personId>` |'));
  });

  it('mentions the optional type in the README', () => {
    const readme = readFile('README.md');
    expect(readme).toContain('optional `type`');
  });
});

describe('documents', () => {
  it.each(['../README.md', '../docs/api.md'])('%s says that the two halves of a day do not overlap', (path) => {
    const text = readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(text).toContain('a morning and an afternoon of the same day do not overlap');
  });

  it('describes the report page in the README', () => {
    expect(readFile('README.md')).toContain('| `GET /report?year=` |');
  });

  it('describes the figures of the person page in the README', () => {
    const row = readFile('README.md').split('\n').find((line) => line.startsWith('| `GET /people/<id>` |'));
    expect(row).toContain('allowance');
    expect(row).toContain('holiday days asked for');
    expect(row).toContain('days left');
    expect(row).toContain('only holiday counts');
  });
});
