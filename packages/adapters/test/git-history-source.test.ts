import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { gitHistorySource } from '../src/git/git-history-source.js';

let workDir: string;

function git(date: string, ...args: string[]): void {
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  execFileSync('git', ['-c', 'user.name=Ann', '-c', 'user.email=ann@example.com', ...args], { cwd: workDir, env });
}

function emptyCommit(date: string): void {
  git(date, 'commit', '-q', '--allow-empty', '-m', date);
}

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'fluxion-history-'));
  execFileSync('git', ['init', '-q', workDir]);
  git('2026-03-01T10:00:00Z', 'symbolic-ref', 'HEAD', 'refs/heads/main');
});

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

test('mergeCommitsAreNotReturned', async () => {
  emptyCommit('2026-03-02T10:00:00Z');
  git('2026-03-03T10:00:00Z', 'checkout', '-q', '-b', 'feature');
  emptyCommit('2026-03-03T10:00:00Z');
  git('2026-03-04T10:00:00Z', 'checkout', '-q', 'main');
  git('2026-03-04T10:00:00Z', 'merge', '-q', '--no-ff', '-m', 'merge feature', 'feature');

  const commits = await gitHistorySource.defaultBranchCommits(workDir);

  expect(commits.map(({ committedAt }) => committedAt.slice(0, 10))).toEqual(['2026-03-03', '2026-03-02']);
});
