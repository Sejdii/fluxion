import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  listMetrics,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { UsageError, parseWorkSchedule } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const readyAt = Date.parse('2026-02-02T00:00:00Z');
const MS_PER_HOUR = 60 * 60 * 1000;

function pullRequestWaiting(hours: number, number: number): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(readyAt).toISOString(),
    state: 'merged',
    mergedAt: new Date(readyAt + hours * MS_PER_HOUR).toISOString(),
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function prsWaiting(...hours: number[]): PullRequestActivity[] {
  return hours.map((wait, index) => pullRequestWaiting(wait, index + 1));
}

function query(pullRequests: PullRequestActivity[], overrides: Partial<MetricRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
  const request: MetricRequest = {
    family: 'pr',
    metric: 'reviewWaitingTime',
    statistic: 'distribution',
    period: 'overall',
    since: '2026-02-01',
    until: '2026-03-20',
    ...overrides,
  };
  return queryMetric(ports, request, now);
}

test('reviewWaitingTimeDistributionOverallSpreadsTheRangeAcrossTheBins', async () => {
  const result = await query(prsWaiting(0.5, 2, 2, 6, 12, 30, 72, 72, 200, 3, 5));

  expect(result).toMatchObject({
    range: { since: '2026-02-01', until: '2026-03-20' },
    unit: 'hours',
    distribution: {
      n: 11,
      bins: [
        { lower: 0, upper: 1, count: 1 },
        { lower: 1, upper: 4, count: 3 },
        { lower: 4, upper: 8, count: 2 },
        { lower: 8, upper: 24, count: 1 },
        { lower: 24, upper: 48, count: 1 },
        { lower: 48, upper: 120, count: 2 },
        { lower: 120, count: 1 },
      ],
    },
  });
  expect(result.distribution).not.toHaveProperty('lowSample');
});

test('pullRequestsMergedOutsideTheRangeAreLeftOutOfTheDistribution', async () => {
  const result = await query(prsWaiting(2, 2), { since: '2026-03-01' });

  expect(result.distribution?.n).toBe(0);
});

test('aSmallRangeIsFlaggedAsALowSample', async () => {
  const result = await query(prsWaiting(2, 3));

  expect(result.distribution).toMatchObject({ n: 2, lowSample: true });
});

test('theWorkScheduleMeasuresTheDistributionInWorkingTime', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const result = await query(prsWaiting(24), { workSchedule });

  expect(result).toMatchObject({ workSchedule, distribution: { n: 1 } });
  expect(result.distribution?.bins.find((bin) => bin.count === 1)).toEqual({ lower: 8, upper: 16, count: 1 });
});

test('distributionWithAnyOtherPeriodIsAUsageErrorNamingOverall', async () => {
  const result = query([], { period: 'monthly' });

  await expect(result).rejects.toThrow(
    new UsageError('Statistic "distribution" works only with the "overall" period, got "monthly"'),
  );
});

test('aMetricWithoutADistributionRejectsItAsAnUnsupportedStatistic', async () => {
  const result = query([], { metric: 'prSize' });

  await expect(result).rejects.toThrow(
    new UsageError('Metric "prSize" does not support statistic "distribution". Allowed: median, p90, reviewTime'),
  );
});

test('reviewWaitingTimeListsDistributionAmongItsStatistics', () => {
  const metric = listMetrics().find((summary) => summary.id === 'reviewWaitingTime');

  expect(metric?.statistics).toEqual(['median', 'p90', 'distribution', 'weekdays']);
});
