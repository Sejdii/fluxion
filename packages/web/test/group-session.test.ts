import type { Dashboard, GroupAvailability } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession, type DashboardSource } from '../src/load-session.js';

const today = new Date('2026-11-22T15:00:00Z');
const available: GroupAvailability = { id: 'pr', label: 'Pull requests', description: 'PRs', available: true };
const unavailable: GroupAvailability = {
  id: 'pr',
  label: 'Pull requests',
  description: 'PRs',
  available: false,
  reason: 'acme/app needs gh to be logged in. Run `gh auth login`',
};

const settle = () => new Promise((resolve) => setImmediate(resolve));

const unusedStorage = {
  turnAutoSave: () => Promise.reject(new Error('not used')),
  saveRange: () => Promise.reject(new Error('not used')),
  storage: () => new Promise<never>(() => undefined),
  deleteRepository: () => new Promise<never>(() => undefined),
  deleteAll: () => new Promise<never>(() => undefined),
  sprint: async () => null,
  saveSprint: () => Promise.reject(new Error('not used')),
};

function sourceWith(group: () => GroupAvailability) {
  const calls: string[] = [];
  const source: DashboardSource = {
    localCache: async () => {
      calls.push('localCache');
      return { autoSave: false, bytes: 0 };
    },
    ...unusedStorage,
    repositories: async () => [
      { path: 'app', name: 'acme/app', host: 'github.com' },
      { path: 'lib', name: 'acme/lib', host: 'github.com' },
    ],
    groups: async (repos, refresh) => {
      calls.push(`groups:${repos.join(',')}${refresh ? ':refresh' : ''}`);
      return [group()];
    },
    count: async () => {
      calls.push('count');
      return 3;
    },
    timeZone: async () => null,
    gitDashboard: () => Promise.reject(new Error('not used')),
    dashboard: async () => {
      calls.push('dashboard');
      return {} as Dashboard;
    },
  };
  return { source, calls };
}

async function started(group: () => GroupAvailability) {
  const { source, calls } = sourceWith(group);
  const session = createLoadSession({ source, storage: undefined, today: () => today });
  session.start();
  await settle();
  return { session, calls };
}

test('theOnlyAvailableGroupIsOpenedAutomatically', async () => {
  const { session, calls } = await started(() => available);

  expect(calls).toEqual(['groups:app,lib', 'count', 'dashboard', 'localCache']);
  expect(session.getState()).toMatchObject({ loading: false, error: null, groups: [available] });
});

test('nothingForAGroupIsFetchedWhileItIsUnavailable', async () => {
  const { calls } = await started(() => unavailable);

  expect(calls).toEqual(['groups:app,lib']);
});

test('whenNoGroupIsAvailableTheSessionStaysOnTheEmptyStateWithTheReasons', async () => {
  const { session } = await started(() => unavailable);

  expect(session.getState()).toMatchObject({ loading: false, error: null, activeGroup: null, groups: [unavailable] });
});

test('retryAsksForTheGroupsAgainWhenTheyWereNeverLoaded', async () => {
  const { source, calls } = sourceWith(() => available);
  const answers = [Promise.reject(new Error('boom'))];
  const flaky: DashboardSource = {
    ...source,
    groups: (repos, refresh) => answers.shift() ?? source.groups(repos, refresh),
  };
  const session = createLoadSession({ source: flaky, storage: undefined, today: () => today });
  session.start();
  await settle();

  session.retry();
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, error: null });
  expect(calls).toContain('dashboard');
});

test('theSameSelectionDoesNotAskForTheGroupsAgain', async () => {
  const { session, calls } = await started(() => available);
  const first = session.getState().query!;

  session.apply({ ...first, period: 'weekly' });
  await settle();

  expect(calls.filter((call) => call.startsWith('groups'))).toEqual(['groups:app,lib']);
});

test('aChangedSelectionAsksForTheGroupsAgain', async () => {
  const { session, calls } = await started(() => available);
  const first = session.getState().query!;

  session.apply({ ...first, repos: ['app'] });
  await settle();

  expect(calls.filter((call) => call.startsWith('groups'))).toEqual(['groups:app,lib', 'groups:app']);
});

test('refreshAsksForTheGroupsAgainAndReloadsTheOpenedGroup', async () => {
  const { session, calls } = await started(() => available);
  calls.length = 0;

  session.refresh();
  await settle();

  expect(calls).toEqual(['groups:app,lib:refresh', 'count', 'dashboard', 'localCache']);
});

test('retryAsksTheServerToCheckTheGroupsAgainWhenNoneIsAvailable', async () => {
  const { session, calls } = await started(() => unavailable);

  session.retry();
  await settle();

  expect(calls).toEqual(['groups:app,lib', 'groups:app,lib:refresh']);
});

const git: GroupAvailability = { id: 'git', label: 'Git', description: 'Commits', available: true };
const lockedGit: GroupAvailability = { ...git, available: false, reason: 'acme/lib has no git history' };

async function startedWith(groups: () => GroupAvailability[]) {
  const { source, calls } = sourceWith(() => available);
  const session = createLoadSession({
    source: { ...source, groups: async () => groups() },
    storage: undefined,
    today: () => today,
  });
  session.start();
  await settle();
  return { session, calls };
}

test('withSeveralAvailableGroupsNothingIsFetchedUntilOneIsOpened', async () => {
  const { session, calls } = await startedWith(() => [available, git]);

  expect(calls).toEqual([]);
  expect(session.getState()).toMatchObject({ loading: false, activeGroup: null, groups: [available, git] });
});

test('openingAGroupLoadsIt', async () => {
  const { session, calls } = await startedWith(() => [available, git]);

  session.openGroup('pr');
  await settle();

  expect(calls).toEqual(['count', 'dashboard', 'localCache']);
  expect(session.getState()).toMatchObject({ loading: false, activeGroup: 'pr', error: null });
});

test('theOnlyAvailableGroupIsOpenedEvenWhenAnotherOneIsLocked', async () => {
  const { session } = await startedWith(() => [available, lockedGit]);

  expect(session.getState()).toMatchObject({ loading: false, activeGroup: 'pr' });
});

test('anUnavailableGroupCannotBeOpened', async () => {
  const { session, calls } = await startedWith(() => [unavailable, { ...lockedGit }]);

  session.openGroup('git');
  await settle();

  expect(calls).toEqual([]);
  expect(session.getState()).toMatchObject({ activeGroup: null });
});

test('aLoadedGroupComesBackWithoutFetchingAgain', async () => {
  const { session, calls } = await startedWith(() => [available, git]);
  session.openGroup('pr');
  await settle();
  calls.length = 0;

  session.openGroup('pr');
  await settle();

  expect(calls).toEqual(['localCache']);
  expect(session.getState()).toMatchObject({ loading: false, activeGroup: 'pr' });
});

test('aChangedSelectionDoesNotLoadAGroupThatIsNotOpen', async () => {
  const { session, calls } = await startedWith(() => [available, git]);

  session.apply({ ...session.getState().query!, period: 'weekly' });
  await settle();

  expect(calls).toEqual([]);
});

test('aChangedSelectionReloadsTheOpenGroup', async () => {
  const { session, calls } = await startedWith(() => [available, git]);
  session.openGroup('pr');
  await settle();
  calls.length = 0;

  session.apply({ ...session.getState().query!, period: 'weekly' });
  await settle();

  expect(calls).toEqual(['count', 'dashboard', 'localCache']);
});

test('theOpenGroupShowsItsReasonWhenAChangedSelectionMakesItUnavailable', async () => {
  let groups = [available, git];
  const { session } = await startedWith(() => groups);
  session.openGroup('pr');
  await settle();
  groups = [unavailable, git];

  session.apply({ ...session.getState().query!, repos: ['app'] });
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, activeGroup: 'pr', error: unavailable.reason });
});

test('cancellingAnOpenedGroupLeavesItToBeLoadedAgain', async () => {
  const { session } = await startedWith(() => [available, git]);
  session.openGroup('pr');
  session.cancel();
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, cancelled: true, error: null, activeGroup: 'pr' });
});
