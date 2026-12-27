import { execSync } from 'node:child_process';
import { cpSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gitSandbox, type GitSandbox, type TestRepo } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '../..');
let sandbox: GitSandbox;
let repo: TestRepo;

function commit(...args: string[]) {
  return repo.attempt('commit', '--allow-empty', '-m', 'change', ...args);
}

function runPrepareScript(): void {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  execSync(scripts.prepare, { cwd: repo.directory, env: sandbox.env });
}

beforeEach(() => {
  sandbox = gitSandbox();
  repo = sandbox.repository();
  cpSync(join(ROOT, '.githooks'), join(repo.directory, '.githooks'), { recursive: true });
  runPrepareScript();
});

afterEach(() => sandbox.remove());

test('shouldRefuseCommitOnMainAndNameTheBranchConvention', () => {
  const result = commit();

  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('feature/, bugfix/ or prototype/');
  expect(result.stderr).toContain('CLAUDE.md');
});

test.each(['feature/1-a', 'bugfix/2-b', 'prototype/3-c'])('shouldAllowCommitOn %s', (branch) => {
  repo.branch(branch);

  const result = commit();

  expect(result.status).toBe(0);
});

test('shouldAllowCommitOnMainWhenHookIsBypassed', () => {
  const result = commit('--no-verify');

  expect(result.status).toBe(0);
});
