import { expect, test } from 'vitest';
import { InMemoryGitHistorySource } from '#src/domain/index.ts';
import { gitGroup, groupAvailability } from '#test/domain/groups-over.ts';

const notes = { path: 'notes', name: 'notes' };
const app: { path: string; name: string; host?: string } = { path: 'app', name: 'acme/app', host: 'gitlab.com' };

function check(
  history: InMemoryGitHistorySource,
  repositories: { path: string; name: string; host?: string }[] = [app],
) {
  return groupAvailability(repositories, history).then((groups) => groups.find(({ id }) => id === 'git'));
}

test('listingTheGroupsReadsNoCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.defaultBranchCommits = () => Promise.reject(new Error('commits were read'));

  const groups = await groupAvailability([app], history);

  expect(groups).toContainEqual(expect.objectContaining({ id: 'git', available: true }));
});

test('gitHistoryNeedsNeitherGhNorARemote', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('notes', [
    {
      committedAt: '2026-03-10T10:00:00Z',
      additions: 1,
      deletions: 0,
      isRevert: false,
      authorEmail: 'ann@acme.dev',
      coAuthorEmails: [],
    },
  ]);

  expect(await check(history, [notes])).toEqual({
    id: 'git',
    label: 'Git history',
    description: expect.any(String),
    noun: 'commits',
    loadingMessages: ['Reading git history…', 'Adding up lines…', 'Building charts…'],
    options: ['part', 'onlyAuthor'],
    chartCount: 5,
    available: true,
  });
});

test('gitHistoryIsUnavailableWhenGitIsMissing', async () => {
  const history = new InMemoryGitHistorySource();
  history.failWith('app', 'noGit');

  expect(await check(history)).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/app needs git'),
  });
});

test('gitHistoryIsUnavailableForARepositoryWithoutCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('app', []);

  expect(await check(history)).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/app has no commits'),
  });
});

test('gitHistoryIsUnavailableWithoutADefaultBranch', async () => {
  const history = new InMemoryGitHistorySource();
  history.failWith('app', 'noDefaultBranch');

  expect(await check(history)).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/app has no default branch'),
  });
});

test('oneUnavailableRepositoryMakesTheWholeGroupUnavailable', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('notes', [
    {
      committedAt: '2026-03-10T10:00:00Z',
      additions: 1,
      deletions: 0,
      isRevert: false,
      authorEmail: 'ann@acme.dev',
      coAuthorEmails: [],
    },
  ]);
  history.set('app', []);

  const group = await check(history, [notes, app]);

  expect(group?.reason).toContain('acme/app');
  expect(group?.reason).not.toContain('notes');
});

test('gitHistoryOwnsLinesChangedAndCommits', () => {
  const { listing } = gitGroup(new InMemoryGitHistorySource());

  expect(listing.metrics().map(({ id }) => id)).toEqual([
    'linesChanged',
    'commits',
    'revertRate',
    'agentCommits',
    'totalLines',
  ]);
});

test('gitHistoryDrawsAChartForEachOfItsMetrics', async () => {
  const groups = await groupAvailability([app], new InMemoryGitHistorySource());

  expect(groups.map(({ id, chartCount }) => ({ id, chartCount }))).toEqual([{ id: 'git', chartCount: 5 }]);
});

test('aRefreshKeepsNoProblemOfARepository', async () => {
  const history = new InMemoryGitHistorySource();
  history.failWith('app', 'noGit');
  const group = gitGroup(history);
  await group.unavailableReason(app);
  history.set('app', []);

  group.recheckAvailability();
  await group.refresh();

  expect(await group.unavailableReason(app)).toContain('acme/app has no commits');
});
