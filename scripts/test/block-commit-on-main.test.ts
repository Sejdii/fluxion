import { execSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '../..');
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Dev',
  GIT_AUTHOR_EMAIL: 'dev@example.com',
  GIT_COMMITTER_NAME: 'Dev',
  GIT_COMMITTER_EMAIL: 'dev@example.com',
};

let repo: string;

function git(...args: string[]) {
  return spawnSync('git', args, { cwd: repo, env, encoding: 'utf8' });
}

function commit(...args: string[]) {
  return git('commit', '--allow-empty', '-m', 'change', ...args);
}

function runPrepareScript(): void {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  execSync(scripts.prepare, { cwd: repo, env });
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fluxion-hooks-'));
  git('init', '--initial-branch=main');
  cpSync(join(ROOT, '.githooks'), join(repo, '.githooks'), { recursive: true });
  runPrepareScript();
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

test('shouldRefuseCommitOnMainAndNameTheBranchConvention', () => {
  const result = commit();

  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('feature/, bugfix/ or prototype/');
  expect(result.stderr).toContain('CLAUDE.md');
});

test.each(['feature/1-a', 'bugfix/2-b', 'prototype/3-c'])('shouldAllowCommitOn %s', (branch) => {
  git('switch', '--create', branch);

  const result = commit();

  expect(result.status).toBe(0);
});

test('shouldAllowCommitOnMainWhenHookIsBypassed', () => {
  const result = commit('--no-verify');

  expect(result.status).toBe(0);
});
