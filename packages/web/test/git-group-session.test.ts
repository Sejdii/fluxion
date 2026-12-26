import { expect, test } from 'vitest';
import { createLoadSession } from '../src/load-session.js';
import { byGroup, fakeSource } from './fake-source.js';
import { aDashboard } from './builders/dashboard.js';
import { aGitDashboard } from './builders/git-dashboard.js';
import { aGroup } from './builders/group.js';

const today = new Date('2026-11-22T15:00:00Z');
const available = aGroup();
const gitGroup = aGroup({ id: 'git', label: 'Git history', description: 'Git' });
const settle = () => new Promise((resolve) => setImmediate(resolve));

function sourceWith(calls: string[]) {
  return fakeSource({
    groups: async (repos) => {
      calls.push(`groups:${repos.join(',')}`);
      return [available, gitGroup];
    },
    count: async () => 3,
    result: byGroup({
      pr: async () => {
        calls.push('dashboard');
        return aDashboard();
      },
      git: async () => {
        calls.push('git');
        return aGitDashboard();
      },
    }),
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
  expect(session.getState().results['git']).toEqual(aGitDashboard());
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

async function onGitHistory() {
  const asked: boolean[] = [];
  const source = fakeSource({
    groups: async () => [gitGroup],
    result: byGroup({ git: async (_query, refresh) => (asked.push(refresh), aGitDashboard()) }),
  });
  const session = createLoadSession({ source, storage: undefined, today: () => today });
  session.start();
  await settle();
  return { session, asked };
}

test('refreshingGitHistoryDoesNotAskTheServerToRefresh', async () => {
  const { session, asked } = await onGitHistory();

  session.refresh();
  await settle();

  expect(asked).toEqual([false, false]);
});

test('aRepeatedZoomOfGitHistoryIsNotFetchedAgain', async () => {
  const { session, asked } = await onGitHistory();
  const spring = { since: '2026-03-01', until: '2026-05-31' };
  session.zoom(spring);
  await settle();
  session.zoomOut();
  await settle();

  session.zoom(spring);
  await settle();

  expect(asked).toHaveLength(2);
});
