import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type CommitActivity,
  type GitDashboard,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../src/composition.js';
import { createDashboardApp } from '../src/http/dashboard-app.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'app' };
const lib: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'lib' };
const checkouts = [
  { path: 'app', repository: app },
  { path: 'lib', repository: lib },
];

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false };
}

function watching(calls: { pullRequests: number }) {
  return {
    ...new InMemoryPullRequestSource(),
    mergedPullRequests: () => (calls.pullRequests++, Promise.resolve([])),
    repositoryExists: () => (calls.pullRequests++, Promise.resolve(true)),
    countMergedPullRequests: () => (calls.pullRequests++, Promise.resolve(0)),
    pullRequest: () => (calls.pullRequests++, Promise.reject(new Error('not used'))),
  };
}

async function world() {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 5, 2), commit('2026-04-14T10:00:00Z', 1, 4)]);
  history.set('/work/lib', [commit('2026-03-12T10:00:00Z', 10, 0)]);
  const calls = { pullRequests: 0, github: 0 };
  const watched = watching(calls);
  const dashboard = await composeDashboard(
    {
      pullRequests: watched,
      gitHistory: history,
      repositories: locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path))),
      githubAccess: () => (calls.github++, Promise.resolve({ state: 'missing' })),
      readMigrations: () => Promise.resolve([]),
      exportStore: () => new InMemoryExportStore(),
      localCache: new InMemoryLocalCache(),
      autoSave: new InMemoryAutoSaveSetting(),
      defaultPort: new InMemoryDefaultPortSetting(),
      sprint: new InMemorySprintSetting(),
      agentList: new InMemoryAgentListSetting(),
      now: () => new Date('2026-05-20T10:00:00Z'),
    },
    {},
  );
  return { history, calls, api: createDashboardApp(dashboard, '/srv/web') };
}

function metricOf(body: GitDashboard, part: 'added' | 'deleted' | 'changed') {
  const id = `lines${part[0]?.toUpperCase()}${part.slice(1)}`;
  const metric = body.metrics.find((candidate) => candidate.id === id);
  if (!metric) throw new Error(`No metric ${id}`);
  return metric;
}

const RANGE = 'period=monthly&since=2026-03-01&until=2026-04-30';

async function gitJob(api: Awaited<ReturnType<typeof world>>['api'], query = RANGE): Promise<Response> {
  return api.request(`/api/git/jobs?${query}`, { method: 'POST' });
}

test('theGitJobAnswersAddedDeletedAndChangedForEveryPeriod', async () => {
  const { api } = await world();

  const response = await gitJob(api);
  const body = (await response.json()) as GitDashboard;

  expect(response.status).toBe(200);
  const totals = (part: 'added' | 'deleted' | 'changed') =>
    metricOf(body, part).rows.map((row) => [row.period, row.values['total']]);
  expect(totals('added')).toEqual([
    ['2026-03', 15],
    ['2026-04', 1],
  ]);
  expect(totals('deleted')).toEqual([
    ['2026-03', 2],
    ['2026-04', 4],
  ]);
  expect(totals('changed')).toEqual([
    ['2026-03', 17],
    ['2026-04', 5],
  ]);
});

test('theSingleValueAndTheTrendComeWithEachPart', async () => {
  const { api } = await world();

  const body = (await (await gitJob(api)).json()) as GitDashboard;

  expect(metricOf(body, 'changed').singleValue).toMatchObject({ n: 3, values: { total: 22 } });
  expect(metricOf(body, 'added').singleValue.values['total']).toBe(16);
  expect(metricOf(body, 'deleted').trend.verdict).toBe('notEnoughPeriods');
});

test('theGitJobAnswersCommitsAndTheirDailyRate', async () => {
  const { api } = await world();

  const body = (await (await gitJob(api)).json()) as GitDashboard;

  const byId = (id: string) => body.metrics.find((metric) => metric.id === id);
  expect(byId('commits')?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-03', 2],
    ['2026-04', 1],
  ]);
  expect(byId('commits')?.singleValue.values['total']).toBe(3);
  expect(byId('commits')?.trend.verdict).toBe('notEnoughPeriods');
  expect(byId('commitsPerDay')?.singleValue.values['total']).toBe(3 / 61);
});

test('theReposParameterPoolsOnlyTheSelectedRepositories', async () => {
  const { api } = await world();

  const body = (await (await gitJob(api, `${RANGE}&repos=lib`)).json()) as GitDashboard;

  expect(body.repositories).toEqual(['acme/lib']);
  expect(metricOf(body, 'added').singleValue.values['total']).toBe(10);
});

test('theWorkScheduleOverridesPeriodsAndNonWorkingDays', async () => {
  const { api } = await world();

  const body = (await (
    await gitJob(
      api,
      'period=daily&since=2026-03-09&until=2026-03-13&workDays=Mon-Fri&workHours=09:00-17:00&timezone=UTC',
    )
  ).json()) as GitDashboard;

  expect(body.workSchedule).toMatchObject({ timeZone: 'UTC' });
  expect(metricOf(body, 'added').rows.map((row) => row.period)).toEqual([
    '2026-03-09',
    '2026-03-10',
    '2026-03-11',
    '2026-03-12',
    '2026-03-13',
  ]);
});

test('aPeriodInProgressAndAPartialPeriodAreMarked', async () => {
  const { api } = await world();

  const body = (await (await gitJob(api, 'period=monthly&since=2026-04-10&until=2026-05-20')).json()) as GitDashboard;

  expect(metricOf(body, 'changed').rows).toMatchObject([
    { period: '2026-04', partial: true },
    { period: '2026-05', partial: true, inProgress: true },
  ]);
});

test('aRepositoryGitCannotReadFailsTheJobWithItsReason', async () => {
  const { api, history } = await world();
  history.failWith('/work/lib', 'noGit');

  const response = await gitJob(api);

  expect([response.status, await response.json()]).toEqual([
    502,
    { error: expect.stringContaining('acme/lib needs git') },
  ]);
});

test('theGitJobIsPolledByItsId', async () => {
  const { api } = await world();
  const started = (await (await gitJob(api, RANGE)).json()) as GitDashboard;

  expect(started.metrics).toHaveLength(9);
  expect((await api.request('/api/git/jobs/unknown')).status).toBe(404);
});

test('nothingIsReadFromGitHubOrGitUntilTheGroupIsOpened', async () => {
  const { api, calls, history } = await world();
  let reads = 0;
  const read = history.defaultBranchCommits.bind(history);
  history.defaultBranchCommits = (path) => (reads++, read(path));

  await api.request('/api/groups?repos=app');
  await api.request('/api/repositories');
  expect(reads).toBe(0);
  const githubAfterGroups = calls.github;

  await gitJob(api);
  expect(reads).toBeGreaterThan(0);
  expect(calls.pullRequests).toBe(0);
  expect(calls.github).toBe(githubAfterGroups);
});

test('aShallowRepositoryKeepsGitAvailableAndCarriesAWarningNotice', async () => {
  const { api, history } = await world();
  history.markShallow('/work/app');

  const response = await gitJob(api);
  const body = (await response.json()) as GitDashboard;

  expect(response.status).toBe(200);
  expect(body.panels).toEqual([
    { kind: 'notice', tone: 'warning', text: expect.stringContaining('acme/app is a shallow clone') },
  ]);
});

test('noNoticeIsCarriedWhenNoRepositoryIsShallow', async () => {
  const { api } = await world();

  const body = (await (await gitJob(api)).json()) as GitDashboard;

  expect(body.panels).toEqual([]);
});
