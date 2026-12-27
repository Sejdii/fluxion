import { gitSandbox, type GitSandbox, type TestRepo } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { gitHistorySource } from '../../src/adapters/git-history-source.js';

let sandbox: GitSandbox;
let repo: TestRepo;

beforeEach(() => {
  sandbox = gitSandbox();
  repo = sandbox.repository();
});

afterEach(() => sandbox.remove());

test('mergeCommitsAreNotReturned', async () => {
  repo
    .commit({ on: '2026-03-02T10:00:00Z' })
    .branch('feature')
    .commit({ on: '2026-03-03T10:00:00Z' })
    .switchTo('main')
    .merge('feature', { on: '2026-03-04T10:00:00Z' });

  const commits = await gitHistorySource.defaultBranchCommits(sandbox.root);

  expect(commits.map(({ committedAt }) => committedAt.slice(0, 10))).toEqual(['2026-03-03', '2026-03-02']);
});

async function revertFlags(): Promise<boolean[]> {
  const commits = await gitHistorySource.defaultBranchCommits(sandbox.root);
  return commits.map(({ isRevert }) => isRevert);
}

function commitWithSubject(on: string, message: string): void {
  repo.commit({ on, message });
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
  repo
    .commit({ on: '2026-03-02T10:00:00Z' })
    .branch('feature')
    .commit({ on: '2026-03-03T10:00:00Z' })
    .switchTo('main')
    .merge('feature', { message: 'Revert "Merge pull request #7"', on: '2026-03-04T10:00:00Z' });

  expect(await revertFlags()).toEqual([false, false]);
});

test('aSubjectThatOnlyMentionsRevertIsNotFlagged', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Do not revert "this" by accident');
  commitWithSubject('2026-03-03T10:00:00Z', 'revert "lowercase"');

  expect(await revertFlags()).toEqual([false, false]);
});

test('unusualSubjectsStillReadTheCommitDate', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Revert "a\tb"\n\nbody line');
  repo.commit({ on: '2026-03-03T10:00:00Z', message: '' });

  const commits = await gitHistorySource.defaultBranchCommits(sandbox.root);

  expect(commits.map(({ committedAt, isRevert }) => [committedAt.slice(0, 10), isRevert])).toEqual([
    ['2026-03-03', false],
    ['2026-03-02', true],
  ]);
});

async function identities() {
  const commits = await gitHistorySource.defaultBranchCommits(sandbox.root);
  return commits.map(({ authorEmail, coAuthorEmails }) => ({ authorEmail, coAuthorEmails }));
}

test('theAuthorEmailAndEveryCoAuthorEmailAreRead', async () => {
  commitWithSubject(
    '2026-03-02T10:00:00Z',
    'Add login\n\nCo-authored-by: Claude <noreply@anthropic.com>\nCo-authored-by: Bob <bob@example.com>',
  );

  expect(await identities()).toEqual([
    { authorEmail: 'ann@example.com', coAuthorEmails: ['noreply@anthropic.com', 'bob@example.com'] },
  ]);
});

test('aCoAuthorLineThatIsNotAGitTrailerIsRead', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Add login\n\nCloses #97\nCO-AUTHORED-BY: Claude <noreply@anthropic.com>');

  expect(await identities()).toMatchObject([{ coAuthorEmails: ['noreply@anthropic.com'] }]);
});

test('anIndentedCoAuthorLineIsRead', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Squash\n\n    Co-authored-by: Claude <noreply@anthropic.com>\n\nDone');

  expect(await identities()).toMatchObject([{ coAuthorEmails: ['noreply@anthropic.com'] }]);
});

test('aCoAuthorMentionedInsideALineIsNotRead', async () => {
  commitWithSubject('2026-03-02T10:00:00Z', 'Add login\n\nDrop the Co-authored-by: Bob <bob@example.com> line');

  expect(await identities()).toMatchObject([{ coAuthorEmails: [] }]);
});

test('linesAreStillCountedForACommitWithABodyThatLooksLikeNumstat', async () => {
  repo.commit({ on: '2026-03-02T10:00:00Z', message: 'Add a\n\n7\t7\tnot-a-file', files: { 'a.txt': 2 } });

  const [commit] = await gitHistorySource.defaultBranchCommits(sandbox.root);

  expect(commit).toMatchObject({ additions: 2, deletions: 0 });
});
