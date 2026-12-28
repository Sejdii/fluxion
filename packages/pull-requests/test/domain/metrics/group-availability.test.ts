import { expect, test } from 'vitest';
import type { GithubAccess } from '#src/domain/index.ts';
import { groupAvailability, groupsOver } from '#test/domain/metrics/groups-over.ts';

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

const listings = () => groupsOver(accessOf(ready).github).map(({ listing }) => listing);

test('aGroupOwnsItsMetrics', () => {
  const [group] = listings();

  expect(group?.metrics().map(({ id }) => id)).toContain('prsMerged');
});

test('pullRequestsDrawsSevenCharts', async () => {
  const { github } = accessOf(ready);

  const groups = await groupAvailability([app], github);

  expect(groups.map(({ id, chartCount }) => ({ id, chartCount }))).toEqual([{ id: 'pr', chartCount: 7 }]);
});

test('pullRequestsIsAvailableWhenGhServesEveryRepository', async () => {
  const { github } = accessOf(ready);

  const groups = await groupAvailability([app], github);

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

  const [group] = await groupAvailability([app], github);

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('acme/app needs the gh CLI') });
});

test('loggedOutGhMakesPullRequestsUnavailableWithItsReason', async () => {
  const { github } = accessOf({ state: 'loggedOut' });

  const [group] = await groupAvailability([app], github);

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('gh to be logged in') });
});

test('aRemoteGhDoesNotKnowMakesPullRequestsUnavailable', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([{ path: '.', name: 'acme/lib', host: 'gitlab.com' }], github);

  expect(group).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/lib has its remote on gitlab.com'),
  });
});

test('aRepositoryWithoutARemoteMakesPullRequestsUnavailableWithoutAskingGh', async () => {
  const { github, calls } = accessOf({ state: 'missing' });

  const [group] = await groupAvailability([{ path: '.', name: 'notes' }], github);

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('notes has no remote') });
  expect(calls.count).toBe(0);
});

test('theReasonNamesTheRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([app, { path: '.', name: 'acme/lib', host: 'gitlab.com' }], github);

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).not.toContain('acme/app');
});

test('hostNamesAreComparedWithoutRegardToCase', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([{ path: '.', name: 'acme/app', host: 'GitHub.com' }], github);

  expect(group?.available).toBe(true);
});

test('theReasonNamesEveryRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability(
    [app, { path: '.', name: 'acme/lib', host: 'gitlab.com' }, { path: '.', name: 'notes' }],
    github,
  );

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).toContain('notes');
});
