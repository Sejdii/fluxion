import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  type GithubAccess,
  type PullRequestSource,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../src/composition.js';
import { createDashboardApp } from '../src/http/dashboard-app.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const lib: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'lib' };

function watched(source: InMemoryPullRequestSource, calls: string[]): PullRequestSource {
  const note = (name: string) => void calls.push(name);
  return {
    mergedPullRequests: (repository, range) => (note('merged'), source.mergedPullRequests(repository, range)),
    repositoryExists: (repository) => (note('exists'), source.repositoryExists(repository)),
    countMergedPullRequests: (repository, span) => (note('count'), source.countMergedPullRequests(repository, span)),
    pullRequest: (repository, number) => (note('pullRequest'), source.pullRequest(repository, number)),
  };
}

const checkouts = [
  { path: 'app', repository: app },
  { path: 'lib', repository: lib },
];

async function dashboardWith(checkAccess: () => Promise<GithubAccess>) {
  const sourceCalls: string[] = [];
  const dashboard = await composeDashboard(
    {
      pullRequests: watched(new InMemoryPullRequestSource(), sourceCalls),
      repositories: locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path))),
      gitHistory: new InMemoryGitHistorySource(),
      githubAccess: checkAccess,
      readMigrations: async () => [],
      exportStore: () => new InMemoryExportStore(),
      localCache: new InMemoryLocalCache(),
      autoSave: new InMemoryAutoSaveSetting(),
      defaultPort: new InMemoryDefaultPortSetting(),
      sprint: new InMemorySprintSetting(),
      agentList: new InMemoryAgentListSetting(),
      now: () => new Date('2026-06-20T10:00:00Z'),
    },
    {},
  );
  return { dashboard, sourceCalls };
}

function counting(access: GithubAccess) {
  const calls = { count: 0 };
  return {
    calls,
    check: () => {
      calls.count += 1;
      return Promise.resolve(access);
    },
  };
}

const ready: GithubAccess = { state: 'ready', hosts: ['github.com'] };

test('withoutGhPullRequestsIsUnavailableAndNoGhDataCallIsMade', async () => {
  const { dashboard, sourceCalls } = await dashboardWith(() => Promise.resolve({ state: 'missing' }));

  const [group] = await dashboard.groups({ refresh: false });

  expect(group).toMatchObject({ id: 'pr', available: false, reason: expect.stringContaining('gh CLI') });
  expect(sourceCalls).toEqual([]);
});

test('theReasonNamesTheSelectedRepositoryGhCannotServe', async () => {
  const { dashboard } = await dashboardWith(() => Promise.resolve(ready));

  const [group] = await dashboard.groups({ repos: ['lib'], refresh: false });

  expect(group).toMatchObject({ available: false, reason: expect.stringContaining('acme/lib') });
});

test('aSelectionGhCanServeLeavesPullRequestsAvailable', async () => {
  const { dashboard } = await dashboardWith(() => Promise.resolve(ready));

  const [group] = await dashboard.groups({ repos: ['app'], refresh: false });

  expect(group).toEqual({ id: 'pr', label: 'Pull requests', description: expect.any(String), available: true });
});

test('ghIsAskedOnceForTheSession', async () => {
  const { calls, check } = counting(ready);
  const { dashboard } = await dashboardWith(check);

  await dashboard.groups({ repos: ['app'], refresh: false });
  await dashboard.groups({ repos: ['app'], refresh: false });

  expect(calls.count).toBe(1);
});

test('refreshAsksGhAgain', async () => {
  const { calls, check } = counting(ready);
  const { dashboard } = await dashboardWith(check);

  await dashboard.groups({ repos: ['app'], refresh: false });
  await dashboard.groups({ repos: ['app'], refresh: true });

  expect(calls.count).toBe(2);
});

test('apiGroupsAnswersEachGroupForTheRequestedRepositories', async () => {
  const { dashboard } = await dashboardWith(() => Promise.resolve(ready));
  const api = createDashboardApp(dashboard, '/srv/web');

  const response = await api.request('/api/groups?repos=app');

  expect([response.status, await response.json()]).toEqual([
    200,
    {
      groups: [
        { id: 'pr', label: 'Pull requests', description: expect.any(String), available: true },
        { id: 'git', label: 'Git history', description: expect.any(String), available: true },
      ],
    },
  ]);
});
