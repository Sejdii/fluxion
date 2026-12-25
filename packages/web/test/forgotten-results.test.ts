import type { Dashboard, GitDashboard, GroupAvailability, LocalCacheStorage, ShownSprint } from '@fluxion/core';
import { expect, test } from 'vitest';
import type { LoadSession } from '../src/dashboard-state.js';
import { createLoadSession } from '../src/load-session.js';
import { fakeSource } from './fake-source.js';
import { memoryStorage } from './memory-storage.js';

const today = new Date('2026-11-22T15:00:00Z');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const group = (id: string): GroupAvailability => ({
  id,
  label: id,
  description: id,
  chartCount: 1,
  available: true,
});
const emptyStorage: LocalCacheStorage = { autoSave: false, bytes: 0, months: 0, repositories: [] };

function sourceWith(calls: string[], ids: string[]) {
  return fakeSource({
    groups: async (repos) => {
      calls.push(`groups:${repos.join(',')}`);
      return ids.map(group);
    },
    dashboard: async () => {
      calls.push('pr');
      return {} as Dashboard;
    },
    gitDashboard: async () => {
      calls.push('git');
      return { metrics: [] } as unknown as GitDashboard;
    },
    saveSprint: async () => ({}) as ShownSprint,
    addAgent: async () => [],
    deleteAll: async () => emptyStorage,
  });
}

async function started(ids = ['pr', 'git']) {
  const calls: string[] = [];
  const session = createLoadSession({ source: sourceWith(calls, ids), storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return { session, calls };
}

async function after(session: LoadSession, action: (session: LoadSession) => void): Promise<void> {
  action(session);
  await settle();
}

async function bothLoadedThen(open: string, action: (session: LoadSession) => void) {
  const context = await started();
  const other = open === 'pr' ? 'git' : 'pr';
  await after(context.session, (session) => session.openGroup(other));
  await after(context.session, (session) => session.openGroup(open));
  await after(context.session, action);
  context.calls.length = 0;
  await after(context.session, (session) => session.openGroup(other));
  return context.calls;
}

test('deletingFromTheLocalCacheKeepsTheGitHistory', async () => {
  const calls = await bothLoadedThen('pr', (session) => session.deleteAll());

  expect(calls).toEqual([]);
});

test('deletingFromTheLocalCacheForgetsThePullRequests', async () => {
  const calls = await bothLoadedThen('git', (session) => session.deleteAll());

  expect(calls).toContain('pr');
});

test.each([
  ['pr', 'git'],
  ['git', 'pr'],
])('refreshingOn_%s_ForgetsTheResultsOfTheOtherGroup', async (open, other) => {
  const calls = await bothLoadedThen(open, (session) => session.refresh());

  expect(calls).toEqual([other]);
});

test.each([
  ['pr', 'git'],
  ['git', 'pr'],
])('savingTheSprintOn_%s_ForgetsTheResultsOfTheOtherGroup', async (open, other) => {
  const calls = await bothLoadedThen(open, (session) => session.saveSprint('2026-11-02', '2026-11-13'));

  expect(calls).toEqual([other]);
});

test.each([
  ['pr', 'git'],
  ['git', 'pr'],
])('aChangedAgentListOn_%s_ForgetsTheResultsOfTheOtherGroup', async (open, other) => {
  const calls = await bothLoadedThen(open, (session) => session.addAgent('our-agent'));

  expect(calls).toEqual([other]);
});

test('refreshingForgetsTheAvailabilityOfTheOtherSelections', async () => {
  const { session, calls } = await started();
  const first = session.getState().query!;
  await after(session, (current) => current.apply({ ...first, repos: ['lib'] }));
  await after(session, (current) => current.refresh());
  calls.length = 0;

  await after(session, (current) => current.apply(first));

  expect(calls).toEqual(['groups:app']);
});

test('aGroupTheDashboardCannotLoadStopsLoadingWithoutAnError', async () => {
  const { session, calls } = await started(['dora']);

  expect(session.getState()).toMatchObject({ loading: false, error: null, activeGroup: null });
  expect(calls).toEqual(['groups:app']);
});

test('aModeChosenWithNoOpenGroupLoadsThePullRequests', async () => {
  const { session } = await started();

  await after(session, (current) => current.chooseAgentMode(true));

  expect(session.getState()).toMatchObject({ query: { onlyAuthor: true }, dashboard: {} });
});
