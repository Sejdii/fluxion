import { InMemoryPublicHolidays } from '@fluxion/insight';
import { panelOf } from '#test/domain/metric-panel.ts';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { NoSprintError } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const NOW = new Date('2026-05-20T10:00:00Z');
const sprint = { start: '2026-05-04', end: '2026-05-15' };
const RANGE = { since: '2026-05-04', until: '2026-05-31' };

function merged(number: number, mergedAt: string, commented = false): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: commented ? [{ actor: new Account('bob', false), at: '2025-01-02T00:00:00Z' }] : [],
    reviewComments: [],
    reviews: [],
  };
}

function prPorts(...pullRequests: PullRequestActivity[]) {
  const source = new InMemoryPullRequestSource();
  source.set(app, pullRequests);
  return {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(app),
  };
}

function mergedOn(...days: string[]) {
  return prPorts(...days.map((day, index) => merged(index + 1, `${day}T12:00:00Z`)));
}

function rows(ports: ReturnType<typeof prPorts>, overrides: Partial<MetricRequest> = {}) {
  const request = { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'sprint', sprint };
  return queryMetric(ports, { ...request, ...overrides }, NOW).then((result) => result.rows);
}

const labels = async (read: ReturnType<typeof rows>) => (await read).map(({ period }) => period);

test('aPullRequestSprintQueryWithNoSprintSetIsAUsageError', async () => {
  await expect(rows(mergedOn(), { sprint: undefined })).rejects.toThrow('No sprint is set. Set a sprint first');
});

test('aSprintDashboardWithNoSprintSetIsAUsageError', async () => {
  await expect(readPullRequests(prPorts(), { period: 'sprint', ...RANGE }, NOW)).rejects.toThrow(new NoSprintError());
});

test('pullRequestsAreGroupedPerSprintBeforeAndAfterTheGivenOne', async () => {
  const ports = mergedOn('2026-04-22', '2026-05-10', '2026-05-17', '2026-05-19');

  const read = await rows(ports, { since: '2026-04-20', until: '2026-05-20' });

  expect(read.map((row) => [row.period, row.n, row.inProgress])).toEqual([
    ['2026-04-20', 1, undefined],
    ['2026-05-04', 2, undefined],
    ['2026-05-18', 1, true],
  ]);
});

test('withoutSinceItCoversTwelveSprintsEndingWithTheOneContainingToday', async () => {
  const periods = await labels(rows(mergedOn()));

  expect([periods.length, periods[0], periods.at(-1)]).toEqual([12, '2025-12-15', '2026-05-18']);
});

test('withoutSinceTheLastSprintIsTheOneContainingUntil', async () => {
  const periods = await labels(rows(mergedOn(), { until: '2026-03-10' }));

  expect([periods.length, periods.at(-1)]).toEqual([12, '2026-03-09']);
});

test('aSprintCutOffByTheRangeIsPartialAsAWeekIs', async () => {
  const read = await rows(mergedOn(), { since: '2026-05-06', until: '2026-05-25' });

  expect(read.map((row) => [row.period, row.inProgress])).toEqual([
    ['2026-05-04', undefined],
    ['2026-05-18', true],
  ]);
});

test('thePullRequestDashboardGroupsMergedPullRequestsPerSprint', async () => {
  const ports = mergedOn('2026-05-05', '2026-05-14', '2026-05-19');

  const dashboard = await readPullRequests(ports, { period: 'sprint', sprint, ...RANGE }, NOW);

  const prsMerged = dashboard.metrics.find(({ id }) => id === 'prsMerged');
  expect(prsMerged?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-05-04', 2],
    ['2026-05-18', 1],
  ]);
});

test('commentedPullRequestsFollowSprintsToo', async () => {
  const ports = prPorts(merged(1, '2026-05-05T12:00:00Z', true), merged(2, '2026-05-19T12:00:00Z'));

  const dashboard = await readPullRequests(ports, { period: 'sprint', sprint, ...RANGE }, NOW);

  const panel = panelOf(
    dashboard.metrics.find(({ id }) => id === 'comments'),
    'share',
  )?.share;
  expect(panel?.rows.map((row) => [row.period, row.part])).toEqual([
    ['2026-05-04', 1],
    ['2026-05-18', 0],
  ]);
});

test('theTrendUsesAtMostFourSprintsPerEndAndLeavesOutTheSprintInProgress', async () => {
  const starts = Array.from({ length: 18 }, (_, index) => Date.UTC(2025, 8, 22) + index * 14 * 86_400_000);
  const ports = prPorts(
    ...starts.flatMap((start, index) =>
      Array.from({ length: 5 }, (_, day) =>
        merged(index * 10 + day, new Date(start + (day + 1) * 86_400_000).toISOString()),
      ),
    ),
  );

  const request = { period: 'sprint', sprint, since: '2025-09-22', until: '2026-05-20' };
  const dashboard = await readPullRequests(ports, request, NOW);

  expect(dashboard.metrics.find(({ id }) => id === 'prsMerged')?.trend).toMatchObject({
    first: { periods: ['2025-09-22', '2025-10-06', '2025-10-20', '2025-11-03'] },
    last: { periods: ['2026-03-23', '2026-04-06', '2026-04-20', '2026-05-04'] },
  });
});
