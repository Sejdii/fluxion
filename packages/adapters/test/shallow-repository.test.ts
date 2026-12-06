import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { gitHistorySource } from '../src/git/git-history-source.js';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'fluxion-shallow-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'ignore' });
}

test('aShallowCloneIsDetectedAndAFullRepositoryIsNot', async () => {
  const origin = join(root, 'origin');
  mkdirSync(origin);
  git(origin, 'init', '-q');
  git(origin, 'commit', '-q', '--allow-empty', '-m', 'one');
  git(origin, 'commit', '-q', '--allow-empty', '-m', 'two');
  const shallow = join(root, 'shallow');
  git(root, 'clone', '-q', '--depth', '1', `file://${origin}`, shallow);

  expect(await gitHistorySource.isShallow(shallow)).toBe(true);
  expect(await gitHistorySource.isShallow(origin)).toBe(false);
});
