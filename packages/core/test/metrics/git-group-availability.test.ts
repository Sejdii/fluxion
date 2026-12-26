import { expect, test } from 'vitest';
import { InMemoryGitHistorySource, type GithubAccess } from '../../src/index.js';
import { groupAvailability } from './groups-over.js';

const missing: GithubAccess = { state: 'missing' };
const notes = { path: 'notes', name: 'notes' };
const app: { path: string; name: string; host?: string } = { path: 'app', name: 'acme/app', host: 'gitlab.com' };

function check(
  history: InMemoryGitHistorySource,
  repositories: { path: string; name: string; host?: string }[] = [app],
) {
  return groupAvailability(repositories, () => Promise.resolve(missing), history).then((groups) =>
    groups.find(({ id }) => id === 'git'),
  );
}

test('gitHistoryIsListedNextToPullRequests', async () => {
  const groups = await groupAvailability([], () => Promise.resolve(missing), new InMemoryGitHistorySource());

  expect(groups.map(({ id, label }) => ({ id, label }))).toEqual([
    { id: 'pr', label: 'Pull requests' },
    { id: 'git', label: 'Git history' },
  ]);
});

test('listingTheGroupsReadsNoCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.defaultBranchCommits = () => Promise.reject(new Error('commits were read'));

  const groups = await groupAvailability([app], () => Promise.resolve(missing), history);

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
    chartCount: 4,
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
