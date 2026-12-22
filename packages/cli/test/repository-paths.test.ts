import {
  InMemoryExportStore,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  UsageError,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard, composeRunners, type Adapters } from '../src/composition.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const sibling: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'sibling' };

const checkouts = new Map([
  ['.', app],
  ['..tools', sibling],
  ['/work/sibling', sibling],
  ['../sibling', sibling],
]);

function adapters(): Adapters {
  return {
    pullRequests: new InMemoryPullRequestSource(),
    repositories: locatorOf('/work/app', (paths = ['.']) =>
      paths.map((path) => ({ path, repository: checkouts.get(path)! })),
    ),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-03-20T10:00:00Z'),
  };
}

test('theDashboardListsTheRepositoriesGivenOnTheCommandLine', async () => {
  const dashboard = await composeDashboard(adapters(), { repos: ['../sibling'] });

  const options = await dashboard.repositories();

  expect(options).toEqual([{ path: '../sibling', name: 'acme/sibling', host: 'github.com' }]);
});

test('theDashboardCountsARepositoryOutsideTheFolderThatWasGivenOnTheCommandLine', async () => {
  const dashboard = await composeDashboard(adapters(), { repos: ['../sibling'] });

  const count = await dashboard.count({ repos: ['../sibling'] });

  expect(count.count).toBe(0);
});

test('aStartingRepositoryCanBeRequestedByAnotherSpellingOfItsPath', async () => {
  const dashboard = await composeDashboard(adapters(), { repos: ['/work/sibling'] });

  const count = await dashboard.count({ repos: ['../sibling'] });

  expect(count.count).toBe(0);
});

test('theDashboardRefusesToCountAnOutsideRepositoryThatWasNotGivenOnTheCommandLine', async () => {
  const dashboard = await composeDashboard(adapters(), { repos: ['../sibling'] });

  const result = dashboard.count({ repos: ['../secret'] });

  await expect(result).rejects.toThrow(new UsageError('Repository "../secret" is outside /work/app'));
});

test('theDashboardRefusesToQueryAnOutsideRepositoryThatWasNotGivenOnTheCommandLine', async () => {
  const dashboard = await composeDashboard(adapters(), {});

  const result = dashboard.read('pr', { period: 'monthly', repos: ['../sibling'] });

  await expect(result).rejects.toThrow(new UsageError('Repository "../sibling" is outside /work/app'));
});

test('aCommandLineMetricReadsARepositoryOutsideTheFolder', async () => {
  const runners = composeRunners(adapters());

  const result = await runners.metric({
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'overall',
    repos: ['../sibling'],
  });

  expect(result.rows).toMatchObject([{ n: 0 }]);
});

test('theDashboardCountsAnInsideRepositoryWhoseNameStartsWithTwoDots', async () => {
  const dashboard = await composeDashboard(adapters(), {});

  const count = await dashboard.count({ repos: ['..tools'] });

  expect(count.count).toBe(0);
});

test('theDashboardRefusesToCountTheParentFolder', async () => {
  const dashboard = await composeDashboard(adapters(), {});

  const result = dashboard.count({ repos: ['..'] });

  await expect(result).rejects.toThrow(new UsageError('Repository ".." is outside /work/app'));
});
