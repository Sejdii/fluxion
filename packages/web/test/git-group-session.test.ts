import type { Dashboard, GitDashboard, GroupAvailability } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession } from '../src/load-session.js';
import { fakeSource } from './fake-source.js';

const today = new Date('2026-11-22T15:00:00Z');
const available: GroupAvailability = {
  id: 'pr',
  label: 'Pull requests',
  description: 'PRs',
  chartCount: 7,
  available: true,
};
const gitGroup: GroupAvailability = {
  id: 'git',
  label: 'Git history',
  description: 'Git',
  chartCount: 7,
  available: true,
};
const settle = () => new Promise((resolve) => setImmediate(resolve));

function sourceWith(calls: string[]) {
  return fakeSource({
    groups: async (repos) => {
      calls.push(`groups:${repos.join(',')}`);
      return [available, gitGroup];
    },
    count: async () => 3,
    dashboard: async () => {
      calls.push('dashboard');
      return {} as Dashboard;
    },
    gitDashboard: async () => {
      calls.push('git');
      return { metrics: [] } as unknown as GitDashboard;
    },
  });
}

async function twoGroups() {
  const calls: string[] = [];
  const session = createLoadSession({ source: sourceWith(calls), storage: undefined, today: () => today });
  session.start();
  await settle();
  return { session, calls };
}

test('nothingIsFetchedForEitherGroupUntilOneIsOpened', async () => {
  const { calls } = await twoGroups();

  expect(calls).toEqual(['groups:app']);
});

test('openingGitHistoryFetchesOnlyTheGitJobAndNoPullRequests', async () => {
  const { session, calls } = await twoGroups();

  session.openGroup('git');
  await settle();

  expect(calls).toEqual(['groups:app', 'git']);
  expect(session.getState()).toMatchObject({ activeGroup: 'git', loading: false, error: null });
  expect(session.getState().gitDashboard).toEqual({ metrics: [] });
});

test('openingPullRequestsFetchesNothingForGitHistory', async () => {
  const { session, calls } = await twoGroups();

  session.openGroup('pr');
  await settle();

  expect(calls).not.toContain('git');
  expect(calls).toContain('dashboard');
});

test('aLoadedGitHistoryIsKeptInMemoryForTheSameSelection', async () => {
  const { session, calls } = await twoGroups();

  session.openGroup('git');
  await settle();
  session.openGroup('pr');
  await settle();
  session.openGroup('git');
  await settle();

  expect(calls.filter((call) => call === 'git')).toHaveLength(1);
});

test('refreshReloadsTheGitHistoryWhenItIsOpenedAgain', async () => {
  const { session, calls } = await twoGroups();
  session.openGroup('git');
  await settle();

  session.refresh();
  await settle();

  expect(calls.filter((call) => call === 'git')).toHaveLength(2);
});
