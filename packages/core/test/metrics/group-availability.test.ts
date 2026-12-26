import { expect, test } from 'vitest';
import { InMemoryGitHistorySource, listGroups, type GithubAccess } from '../../src/index.js';
import { groupAvailability } from '../../src/metric-groups.js';

const ready: GithubAccess = { state: 'ready', hosts: ['github.com'] };
const app = { path: '.', name: 'acme/app', host: 'github.com' };

function accessOf(access: GithubAccess) {
  const calls = { count: 0 };
  return {
    calls,
    github: () => {
      calls.count += 1;
      return Promise.resolve(access);
    },
  };
}

test('pullRequestsAndGitHistoryAreTheGroups', () => {
  expect(listGroups().map(({ id, label }) => ({ id, label }))).toEqual([
    { id: 'pr', label: 'Pull requests' },
    { id: 'git', label: 'Git history' },
  ]);
});

test('aGroupOwnsItsMetrics', () => {
  const [group] = listGroups();

  expect(group?.metrics().map(({ id }) => id)).toContain('prsMerged');
});

test('gitHistoryOwnsLinesChangedAndCommits', () => {
  const group = listGroups().find(({ id }) => id === 'git');

  expect(group?.metrics().map(({ id }) => id)).toEqual(['linesChanged', 'commits', 'revertRate', 'agentCommits']);
});

test('everyGroupTellsHowManyChartsItDraws', async () => {
  const { github } = accessOf(ready);

  const groups = await groupAvailability([app], github, new InMemoryGitHistorySource());

  expect(groups.map(({ id, chartCount }) => ({ id, chartCount }))).toEqual([
    { id: 'pr', chartCount: 7 },
    { id: 'git', chartCount: 4 },
  ]);
});

test('pullRequestsIsAvailableWhenGhServesEveryRepository', async () => {
  const { github } = accessOf(ready);

  const groups = await groupAvailability([app], github, new InMemoryGitHistorySource());

  expect(groups.filter(({ id }) => id === 'pr')).toEqual([
    {
      id: 'pr',
      label: 'Pull requests',
      description: expect.any(String),
      noun: 'merged PRs',
      loadingMessages: [
        'Loading all 7 metrics…',
        { counted: 'Fetching {count} merged pull requests…', uncounted: 'Fetching pull requests…' },
        'Computing medians…',
        'Building charts…',
      ],
      options: ['includeAgents', 'onlyAuthor'],
      chartCount: 7,
      available: true,
    },
  ]);
});

test('missingGhMakesPullRequestsUnavailableWithItsReason', async () => {
  const { github } = accessOf({ state: 'missing' });

  const [group] = await groupAvailability([app], github, new InMemoryGitHistorySource());

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('acme/app needs the gh CLI') });
});

test('loggedOutGhMakesPullRequestsUnavailableWithItsReason', async () => {
  const { github } = accessOf({ state: 'loggedOut' });

  const [group] = await groupAvailability([app], github, new InMemoryGitHistorySource());

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('gh to be logged in') });
});

test('aRemoteGhDoesNotKnowMakesPullRequestsUnavailable', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability(
    [{ path: '.', name: 'acme/lib', host: 'gitlab.com' }],
    github,
    new InMemoryGitHistorySource(),
  );

  expect(group).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/lib has its remote on gitlab.com'),
  });
});

test('aRepositoryWithoutARemoteMakesPullRequestsUnavailableWithoutAskingGh', async () => {
  const { github, calls } = accessOf({ state: 'missing' });

  const [group] = await groupAvailability([{ path: '.', name: 'notes' }], github, new InMemoryGitHistorySource());

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('notes has no remote') });
  expect(calls.count).toBe(0);
});

test('theReasonNamesTheRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability(
    [app, { path: '.', name: 'acme/lib', host: 'gitlab.com' }],
    github,
    new InMemoryGitHistorySource(),
  );

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).not.toContain('acme/app');
});

test('hostNamesAreComparedWithoutRegardToCase', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability(
    [{ path: '.', name: 'acme/app', host: 'GitHub.com' }],
    github,
    new InMemoryGitHistorySource(),
  );

  expect(group?.available).toBe(true);
});

test('theReasonNamesEveryRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability(
    [app, { path: '.', name: 'acme/lib', host: 'gitlab.com' }, { path: '.', name: 'notes' }],
    github,
    new InMemoryGitHistorySource(),
  );

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).toContain('notes');
});

test('aListedGroupOffersNoWayToReadIt', () => {
  const offered = listGroups().map((group) => Object.keys(group));

  expect(offered).toEqual([
    ['id', 'label', 'description', 'metrics', 'chartCount'],
    ['id', 'label', 'description', 'metrics', 'chartCount'],
  ]);
});
