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

async function revertFlags(): Promise<boolean[]> {
  const commits = await gitHistorySource.defaultBranchCommits(workDir);
  return commits.map(({ isRevert }) => isRevert);
}

function commitWithSubject(date: string, subject: string): void {
  git(date, 'commit', '-q', '--allow-empty', '-m', subject);
}

test('aCommitWhoseSubjectStartsWithRevertIsFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Revert "Add login"');

  expect(await revertFlags()).toEqual([true]);
});

test('anOrdinaryCommitIsNotFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Add login');

  expect(await revertFlags()).toEqual([false]);
});

test('aRevertOfARevertIsFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Revert "Revert "Add login""');

  expect(await revertFlags()).toEqual([true]);
});

test('aRevertOfAMergeCommitIsFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Revert "Merge pull request #7 from acme/login"');

  expect(await revertFlags()).toEqual([true]);
});

test('aMergeCommitIsNeverCounted', async () => {
  emptyCommit('2026-03-02T10:00:00Z');
  git('2026-03-03T10:00:00Z', 'checkout', '-q', '-b', 'feature');
  emptyCommit('2026-03-03T10:00:00Z');
  git('2026-03-04T10:00:00Z', 'checkout', '-q', 'main');
  git('2026-03-04T10:00:00Z', 'merge', '-q', '--no-ff', '-m', 'Revert "Merge pull request #7"', 'feature');

  expect(await revertFlags()).toEqual([false, false]);
});

test('aSubjectThatOnlyMentionsRevertIsNotFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Do not revert "this" by accident');
  commitWithSubject('2026-03-03T10:00:00Z', 'revert "lowercase"');

  expect(await revertFlags()).toEqual([false, false]);
});

test('unusualSubjectsStillReadTheCommitDate', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Revert "a\tb"\n\nbody line');
  git('2026-03-03T10:00:00Z', 'commit', '-q', '--allow-empty', '--allow-empty-message', '-m', '');

  const commits = await gitHistorySource.defaultBranchCommits(workDir);

  expect(commits.map(({ committedAt, isRevert }) => [committedAt.slice(0, 10), isRevert])).toEqual([
    ['2026-03-03', false],
    ['2026-03-02', true],
  ]);
});
