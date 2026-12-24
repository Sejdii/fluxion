import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { githubAccess } from '../../src/github/github-cli-executor.js';

const originalPath = process.env.PATH;

afterEach(() => {
  process.env.PATH = originalPath;
});

test('aMachineWithoutGhReportsItAsMissing', async () => {
  process.env.PATH = mkdtempSync(join(tmpdir(), 'no-gh-'));

  expect(await githubAccess()).toEqual({ state: 'missing' });
});
