import { readDashboard } from './read-dashboard.js';
import {
  InMemoryExportStore,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  parseWorkSchedule,
  type FetchedPullRequest,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard, type Adapters, type DashboardStart } from '../src/composition.js';
import { locatorOf } from './fake-locator.js';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const warsaw = parseWorkSchedule({ timeZone: 'Europe/Warsaw' });
const range = { since: '2026-06-01', until: '2026-06-01' };

const justAfterWarsawMidnight: FetchedPullRequest = {
  number: 1,
  author: null,
  createdAt: '2026-05-01T00:00:00Z',
  mergedAt: '2026-05-31T22:30:00Z',
  additions: 1,
  deletions: 0,
  draftEvents: [],
  comments: [],
  reviewComments: [],
  reviews: [],
};

function dashboardStarted(start: DashboardStart) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [justAfterWarsawMidnight]);
  const adapters: Adapters = {
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'app', repository }]),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: async () => [],
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-06-20T10:00:00Z'),
  };
  return composeDashboard(adapters, start);
}

test('aCountWithoutAScheduleOfItsOwnUsesTheStartSchedule', async () => {
  const dashboard = await dashboardStarted({ workSchedule: warsaw });

  expect((await dashboard.count(range)).count).toBe(1);
});

test('aCountWithTheScheduleTurnedOffCountsUtcDates', async () => {
  const dashboard = await dashboardStarted({ workSchedule: warsaw });

  expect((await dashboard.count({ ...range, workSchedule: null })).count).toBe(0);
});

test('theDashboardKnowsTheTimeZoneItWasStartedWith', async () => {
  const dashboard = await dashboardStarted({ workSchedule: warsaw });

  expect(dashboard.timeZone).toBe('Europe/Warsaw');
});

test('aDashboardStartedWithoutAScheduleHasNoTimeZone', async () => {
  const dashboard = await dashboardStarted({});

  expect(dashboard.timeZone).toBeNull();
});

test('theWeeklyHeatmapUsesTheScheduleOfTheRequestOverTheStartSchedule', async () => {
  const dashboard = await dashboardStarted({ workSchedule: warsaw });
  const utcEvenings = parseWorkSchedule({ days: 'mon-sun', hours: '22:00-23:00', timeZone: 'UTC' });

  const { metrics } = await readDashboard(dashboard, {
    period: 'daily',
    since: '2026-05-31',
    until: '2026-06-01',
    workSchedule: utcEvenings,
  });

  const weeklyHeatmap = metrics.find((metric) => metric.id === 'prsMerged')?.weeklyHeatmap;
  expect(weeklyHeatmap?.merged).toMatchObject({ timeZone: 'UTC', hours: [22], outside: 0, total: 1 });
});
