import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('documents', () => {
  it.each(['../README.md', '../docs/api.md'])('%s says that the two halves of a day do not overlap', (path) => {
    const text = readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(text).toContain('a morning and an afternoon of the same day do not overlap');
  });
});
