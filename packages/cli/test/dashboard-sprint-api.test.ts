import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
  type CommitActivity,
  type Dashboard,
  type GitDashboard,
  type PullRequestActivity,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../src/composition.js';
import { createDashboardApp } from '../src/http/dashboard-app.js';
import { locatorOf } from './fake-locator.js';

const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };
const ann = { login: 'ann', isBot: false };
const bob = { login: 'bob', isBot: false };
const RANGE = 'period=sprint&since=2026-05-04&until=2026-05-31';
const SEVENTEEN_SPRINTS = 'period=sprint&since=2025-09-22&until=2026-05-20';

function pullRequest(number: number, mergedAt: string, commented = false): PullRequestActivity {
  return {
    number,
    author: ann,
    createdAt: '2026-01-01T00:00:00Z',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: commented ? [{ actor: bob, at: '2026-01-02T00:00:00Z' }] : [],
    reviewComments: [],
    reviews: [],
  };
}

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false };
}

function adaptersOver(source: InMemoryPullRequestSource, sprint: InMemorySprintSetting) {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-05-06T10:00:00Z'), commit('2026-05-20T10:00:00Z')]);
  return {
    pullRequests: source,
    gitHistory: history,
    repositories: locatorOf('/work', () => [checkout]),
    githubAccess: () => Promise.resolve({ state: 'ready' as const, hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint,
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
}

async function world(sprint = new InMemorySprintSetting()) {
  const source = new InMemoryPullRequestSource();
  const api = createDashboardApp(await composeDashboard(adaptersOver(source, sprint), {}), '/srv/web');
  const put = (body: unknown) =>
    api.request('/api/sprint', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const job = async <Body>(group: string, query: string) =>
    (await api.request(`/api/${group}/jobs?${query}`, { method: 'POST' })).json() as Promise<Body>;
  return { api, put, job, source, sprint };
}

const SET = { start: '2026-05-04', end: '2026-05-15' };

test('withNoSprintSetTheApiAnswersNoSprint', async () => {
  const { api } = await world();

  const response = await api.request('/api/sprint');

  expect({ status: response.status, body: await response.json() }).toEqual({ status: 200, body: { sprint: null } });
});

test('aSprintIsReadBackWithTheCurrentSprintInFull', async () => {
  const { api } = await world(new InMemorySprintSetting(SET));

  const body = await (await api.request('/api/sprint')).json();

  expect(body).toEqual({
    sprint: { sprint: SET, current: { since: '2026-05-18', until: '2026-05-31' }, days: 14 },
  });
});

test('writingASprintStoresItAndAnswersTheCurrentSprint', async () => {
  const { put, sprint } = await world();

  const response = await put(SET);

  expect({ status: response.status, body: await response.json(), stored: await sprint.get() }).toEqual({
    status: 200,
    body: { sprint: { sprint: SET, current: { since: '2026-05-18', until: '2026-05-31' }, days: 14 } },
    stored: SET,
  });
});

test('anEndBeforeTheStartIsABadRequestAndNothingIsStored', async () => {
  const { put, sprint } = await world();

  const response = await put({ start: '2026-05-15', end: '2026-05-04' });

  expect({ status: response.status, body: await response.json(), stored: await sprint.get() }).toEqual({
    status: 400,
    body: { error: 'The sprint end 2026-05-04 is before its start 2026-05-15' },
    stored: undefined,
  });
});

test('aBodyWithoutDatesIsABadRequest', async () => {
  const { put } = await world();

  expect((await put({ start: '2026-05-04' })).status).toBe(400);
});

test('aSprintQueryWithNoSprintSetIsABadRequestNamingTheCommand', async () => {
  const { api } = await world();

  const response = await api.request(`/api/pr/jobs?${RANGE}`, { method: 'POST' });

  expect(response.status).toBe(400);
  expect(((await response.json()) as { error: string }).error).toContain('fluxion sprint set');
});

test('pullRequestsAreGroupedPerSprint', async () => {
  const { job, source } = await world(new InMemorySprintSetting(SET));
  source.set(checkout.repository, [
    pullRequest(1, '2026-05-05T12:00:00Z'),
    pullRequest(2, '2026-05-14T12:00:00Z'),
    pullRequest(3, '2026-05-19T12:00:00Z'),
  ]);

  const body = await job<Dashboard>('pr', RANGE);

  const merged = body.metrics.find(({ id }) => id === 'prsMerged');
  expect(merged?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-05-04', 2],
    ['2026-05-18', 1],
  ]);
});

test('commentedPullRequestsFollowSprintsToo', async () => {
  const { job, source } = await world(new InMemorySprintSetting(SET));
  source.set(checkout.repository, [
    pullRequest(1, '2026-05-05T12:00:00Z', true),
    pullRequest(2, '2026-05-19T12:00:00Z'),
  ]);

  const body = await job<Dashboard>('pr', RANGE);

  const panel = body.metrics.find(({ commentedPrs }) => commentedPrs)?.commentedPrs;
  expect(panel?.rows.map((row) => [row.period, row.commented])).toEqual([
    ['2026-05-04', 1],
    ['2026-05-18', 0],
  ]);
});

test('commitsAreGroupedPerSprint', async () => {
  const { job } = await world(new InMemorySprintSetting(SET));

  const body = await job<GitDashboard>('git', RANGE);

  const commits = body.metrics.find(({ id }) => id === 'commits');
  expect(commits?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-05-04', 1],
    ['2026-05-18', 1],
  ]);
});

test('editingTheSprintRegroupsPastSprintsWithoutRestarting', async () => {
  const { job, put, source } = await world(new InMemorySprintSetting(SET));
  source.set(checkout.repository, [pullRequest(1, '2026-05-05T12:00:00Z'), pullRequest(2, '2026-05-12T12:00:00Z')]);
  const before = await job<Dashboard>('pr', RANGE);

  await put({ start: '2026-05-11', end: '2026-05-17' });
  const after = await job<Dashboard>('pr', RANGE);

  const labels = (body: Dashboard) => body.metrics[0]?.rows.map((row) => row.period);
  expect({ before: labels(before), after: labels(after) }).toEqual({
    before: ['2026-05-04', '2026-05-18'],
    after: ['2026-05-04', '2026-05-11', '2026-05-18', '2026-05-25'],
  });
});

test('theTrendUsesAtMostFourSprintsPerEndAndLeavesOutTheSprintInProgress', async () => {
  const { job, source } = await world(new InMemorySprintSetting(SET));
  const starts = Array.from({ length: 18 }, (_, index) => Date.UTC(2025, 8, 22) + index * 14 * 86_400_000);
  source.set(
    checkout.repository,
    starts.flatMap((start, sprint) =>
      Array.from({ length: 5 }, (_, day) =>
        pullRequest(sprint * 10 + day, new Date(start + (day + 1) * 86_400_000).toISOString()),
      ),
    ),
  );

  const body = await job<Dashboard>('pr', SEVENTEEN_SPRINTS);

  expect(body.metrics.find(({ id }) => id === 'prsMerged')?.trend).toMatchObject({
    first: { periods: ['2025-09-22', '2025-10-06', '2025-10-20', '2025-11-03'] },
    last: { periods: ['2026-03-23', '2026-04-06', '2026-04-20', '2026-05-04'] },
  });
});

test('fewerThanSixUsableSprintsGiveNoTrend', async () => {
  const { job } = await world(new InMemorySprintSetting(SET));

  const body = await job<GitDashboard>('git', RANGE);

  expect(body.metrics.find(({ id }) => id === 'commits')?.trend).toMatchObject({
    verdict: 'notEnoughPeriods',
    needed: 6,
  });
});
