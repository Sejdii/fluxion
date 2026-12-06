import { expect, test } from 'vitest';
import { groupAvailability, listGroups, type GithubAccess } from '../../src/index.js';

const ready: GithubAccess = { state: 'ready', hosts: ['github.com'] };
const app = { name: 'acme/app', host: 'github.com' };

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

test('pullRequestsIsTheOnlyGroup', () => {
  expect(listGroups().map(({ id, label }) => ({ id, label }))).toEqual([{ id: 'pr', label: 'Pull requests' }]);
});

test('aGroupOwnsItsMetrics', () => {
  const [group] = listGroups();

  expect(group?.metrics().map(({ id }) => id)).toContain('prsMerged');
});

test('pullRequestsIsAvailableWhenGhServesEveryRepository', async () => {
  const { github } = accessOf(ready);

  expect(await groupAvailability([app], github)).toEqual([
    { id: 'pr', label: 'Pull requests', description: expect.any(String), available: true },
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

  const [group] = await groupAvailability([{ name: 'acme/lib', host: 'gitlab.com' }], github);

  expect(group).toMatchObject({
    available: false,
    reason: expect.stringContaining('acme/lib has its remote on gitlab.com'),
  });
});

test('aRepositoryWithoutARemoteMakesPullRequestsUnavailableWithoutAskingGh', async () => {
  const { github, calls } = accessOf({ state: 'missing' });

  const [group] = await groupAvailability([{ name: 'notes' }], github);

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('notes has no remote') });
  expect(calls.count).toBe(0);
});

test('theReasonNamesTheRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([app, { name: 'acme/lib', host: 'gitlab.com' }], github);

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).not.toContain('acme/app');
});

test('hostNamesAreComparedWithoutRegardToCase', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([{ name: 'acme/app', host: 'GitHub.com' }], github);

  expect(group?.available).toBe(true);
});

test('theReasonNamesEveryRepositoryThatCannotServeTheGroup', async () => {
  const { github } = accessOf(ready);

  const [group] = await groupAvailability([app, { name: 'acme/lib', host: 'gitlab.com' }, { name: 'notes' }], github);

  expect(group?.reason).toContain('acme/lib');
  expect(group?.reason).toContain('notes');
});
