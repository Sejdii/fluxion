import { expect, test } from 'vitest';
import type { LoadSession } from '#src/dashboard-state.ts';
import { createLoadSession } from '#src/load-session.ts';
import { aDashboard } from '#test/builders/dashboard.ts';
import { aGitDashboard } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { aLocalCacheStorage } from '#test/builders/local-cache.ts';
import { aShownSprint } from '#test/builders/sprint.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import { memoryStorage } from '#test/memory-storage.ts';
import { pullRequestsOver } from '#test/builders/products.ts';
import type { PullRequestsSession } from '@fluxion/pull-requests/web';

const today = new Date('2026-11-22T15:00:00Z');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const group = (id: string) => aGroup({ id, label: id, description: id });

function sourceWith(calls: string[], ids: string[]) {
  return fakeSource({
    groups: async (repos) => {
      calls.push(`groups:${repos.join(',')}`);
      return ids.map(group);
    },
    result: byGroup({
      pr: async () => {
        calls.push('pr');
        return aDashboard();
      },
      git: async () => {
        calls.push('git');
        return aGitDashboard();
      },
    }),

    saveSprint: async () => aShownSprint(),
    addAgent: async () => [],
  });
}

async function started(ids = ['pr', 'git']) {
  const calls: string[] = [];
  const { products, cache } = pullRequestsOver({ deleteAll: async () => aLocalCacheStorage() });
  const source = sourceWith(calls, ids);
  const session = createLoadSession({ source, products, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return { session, calls, cache };
}

async function after(session: LoadSession, action: (session: LoadSession) => void): Promise<void> {
  action(session);
  await settle();
}

async function bothLoadedThen(open: string, action: (session: LoadSession, cache: PullRequestsSession) => void) {
  const context = await started();
  const other = open === 'pr' ? 'git' : 'pr';
  await after(context.session, (session) => session.openGroup(other));
  await after(context.session, (session) => session.openGroup(open));
  await after(context.session, (session) => action(session, context.cache()));
  context.calls.length = 0;
  await after(context.session, (session) => session.openGroup(other));
  return context.calls;
}

test('deletingFromTheLocalCacheKeepsTheGitHistory', async () => {
  const calls = await bothLoadedThen('pr', (_, cache) => cache.deleteAll());

  expect(calls).toEqual([]);
});

test('deletingFromTheLocalCacheForgetsThePullRequests', async () => {
  const calls = await bothLoadedThen('git', (_, cache) => cache.deleteAll());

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

test('aModeChosenWithNoOpenGroupLoadsNothing', async () => {
  const { session, calls } = await started();

  await after(session, (current) => current.chooseAgentMode(true));

  expect(calls).toEqual(['groups:app']);
});

test('aModeChosenInOneGroupLeavesTheModeOfTheOtherGroup', async () => {
  const { session } = await started();
  await after(session, (current) => current.openGroup('git'));

  await after(session, (current) => current.chooseAgentMode(true));
  await after(session, (current) => current.openGroup('pr'));
  await after(session, (current) => current.chooseAgentMode(false));

  expect(session.getState().query?.onlyAuthor).toEqual({ git: true, pr: false });
});
