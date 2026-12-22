import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  type LocalCacheCoverage,
  type LocalCacheSummary,
  type PullRequestActivity,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../src/composition.js';
import { createDashboardApp } from '../src/http/dashboard-app.js';
import { locatorOf } from './fake-locator.js';

const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
const april = { since: '2026-04-01', until: '2026-04-30' };
const view = 'period=monthly&since=2026-03-01&until=2026-05-20';

function mergedOn(date: string): PullRequestActivity {
  return {
    number: 1,
    author: null,
    createdAt: `${date}T09:00:00Z`,
    mergedAt: `${date}T10:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

async function dashboardOver(localCache = new InMemoryLocalCache()) {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10'), mergedOn('2026-04-10'), mergedOn('2026-05-10')]);
  const autoSave = new InMemoryAutoSaveSetting();
  const useCase = await composeDashboard(
    {
      pullRequests: source,
      repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
      gitHistory: new InMemoryGitHistorySource(),
      githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
      readMigrations: () => Promise.resolve([]),
      exportStore: () => new InMemoryExportStore(),
      localCache,
      autoSave,
      defaultPort: new InMemoryDefaultPortSetting(),
      sprint: new InMemorySprintSetting(),
      agentList: new InMemoryAgentListSetting(),
      now: () => new Date('2026-05-20T10:00:00Z'),
    },
    {},
  );
  const app = createDashboardApp(useCase, '/srv/web');
  const json = async <T>(path: string, init?: RequestInit): Promise<T> =>
    (await Promise.resolve(app.request(path, init))).json() as Promise<T>;
  return { autoSave, localCache, json };
}

test('theDashboardAnswerReportsTheLocalCacheCoverageOfTheView', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, april, [mergedOn('2026-04-10')]);
  const { json } = await dashboardOver(localCache);

  const dashboard = await json<{ localCache: LocalCacheCoverage }>(`/api/pr/jobs?${view}`, { method: 'POST' });

  expect(dashboard.localCache).toEqual({
    months: ['2026-03', '2026-04'],
    inProgress: '2026-05',
    repositories: [{ repository: 'github.com/acme/web', months: ['2026-03', '2026-04'], cached: ['2026-04'] }],
  });
});

test('savingTheRangeOfTheViewAnswersFullCoverage', async () => {
  const { json } = await dashboardOver();
  await json(`/api/pr/jobs?${view}`, { method: 'POST' });

  const coverage = await json<LocalCacheCoverage>(`/api/local-cache/jobs?${view}`, { method: 'POST' });

  expect(coverage.repositories[0]?.cached).toEqual(['2026-03', '2026-04']);
});

const turnAutoSaveOn = { method: 'PUT', body: '{"on":true}' };

test('turningAutoSaveOnPersistsTheSetting', async () => {
  const { json, autoSave } = await dashboardOver();

  await json('/api/local-cache/auto-save', turnAutoSaveOn);

  expect(await autoSave.isOn()).toBe(true);
});

test('turningAutoSaveOnWritesTheEndedMonthsTheDashboardAlreadyFetched', async () => {
  const { json, localCache } = await dashboardOver();
  await json(`/api/pr/jobs?${view}`, { method: 'POST' });

  await json('/api/local-cache/auto-save', turnAutoSaveOn);

  expect((await localCache.usage()).map((usage) => usage.months)).toEqual([2]);
});

test('theLocalCacheStatusReportsTheSizeOnDisk', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, april, [mergedOn('2026-04-10')]);
  const { json } = await dashboardOver(localCache);

  const status = await json<LocalCacheSummary>('/api/local-cache');

  expect(status).toEqual({ autoSave: false, bytes: JSON.stringify([mergedOn('2026-04-10')]).length });
});
