import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { DataError, UsageError } from '@fluxion/insight';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  listMetrics,
  type MetricRequest,
  type PullRequestActivity,
  type PullRequestRecord,
  type RepositoryRef,
} from '#src/domain/index.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { REGISTERED_METRICS } from '#test/domain/features/query-metric/registered-metrics.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

function record(number: number): PullRequestRecord {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    additions: 1,
    deletions: 1,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function mergedAt(timestamp: string, number = 1): PullRequestActivity {
  return { ...record(number), state: 'merged', mergedAt: timestamp };
}

function request(overrides: Partial<MetricRequest> = {}): MetricRequest {
  return {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    since: '2026-01-01',
    until: '2026-03-20',
    ...overrides,
  };
}

function portsWith(...pullRequests: PullRequestActivity[]): MetricPorts {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  return {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
}

test('prsMergedTotalMonthlyCountsMergedPrsPerMonthWithN', async () => {
  const ports = portsWith(
    mergedAt('2026-01-05T10:00:00Z', 1),
    mergedAt('2026-01-20T10:00:00Z', 2),
    mergedAt('2026-02-02T10:00:00Z', 3),
  );

  const result = await queryMetric(ports, request(), now);

  expect(result.rows.slice(0, 2)).toEqual([
    { period: '2026-01', n: 2, value: 2 },
    { period: '2026-02', n: 1, value: 1 },
  ]);
});

test('monthWithoutMergedPrsAppearsWithZeroNAndZeroTotal', async () => {
  const ports = portsWith(mergedAt('2026-01-05T10:00:00Z'));

  const result = await queryMetric(ports, request(), now);

  expect(result.rows[1]).toEqual({ period: '2026-02', n: 0, value: 0 });
});

test('rowsCoverEveryMonthOfTheRange', async () => {
  const ports = portsWith();

  const result = await queryMetric(ports, request(), now);

  expect(result.rows.map((row) => row.period)).toEqual(['2026-01', '2026-02', '2026-03']);
});

test('rowsCrossYearBoundary', async () => {
  const ports = portsWith();

  const result = await queryMetric(ports, request({ since: '2025-11-15', until: '2026-01-02' }), now);

  expect(result.rows.map((row) => row.period)).toEqual(['2025-11', '2025-12', '2026-01']);
});

test('prsMergedCountsByUtcMergeDate', async () => {
  const ports = portsWith(mergedAt('2026-01-31T23:30:00Z', 1), mergedAt('2026-02-01T00:30:00Z', 2));

  const result = await queryMetric(ports, request(), now);

  expect(result.rows.slice(0, 2).map((row) => row.n)).toEqual([1, 1]);
});

test('pullRequestMergedOnTheUntilDateIsIncluded', async () => {
  const ports = portsWith(mergedAt('2026-03-20T23:59:59Z'));

  const result = await queryMetric(ports, request(), now);

  expect(result.rows[2]).toEqual({ period: '2026-03', n: 1, value: 1, inProgress: true });
});

test('pullRequestMergedAfterTheUntilDateIsExcluded', async () => {
  const ports = portsWith(mergedAt('2026-03-21T00:00:00Z'));

  const result = await queryMetric(ports, request(), now);

  expect(result.rows[2]).toEqual({ period: '2026-03', n: 0, value: 0, inProgress: true });
});

test('pullRequestsOfAnotherRepositoryAreNotCounted', async () => {
  const ports = portsWith(mergedAt('2026-01-05T10:00:00Z'));
  const other: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'other' };

  const result = await queryMetric(
    { ...ports, publicHolidays: new InMemoryPublicHolidays(), repositories: new InMemoryRepositoryFinder(other) },
    request(),
    now,
  );

  expect(result.rows[0]).toEqual({ period: '2026-01', n: 0, value: 0 });
});

test('onlySinceGiven_untilDefaultsToToday', async () => {
  const ports = portsWith();

  const result = await queryMetric(ports, request({ until: undefined }), now);

  expect(result.range).toEqual({ since: '2026-01-01', until: '2026-03-20' });
});

test('unknownMetricIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ metric: 'nope' }), now);

  await expect(result).rejects.toThrow(
    new UsageError(
      'Unknown metric "nope" for family "pr". Available: prsMerged, reviewWaitingTime, totalReviewTime, prSize, comments, reviewers, commentedPrs, mergedWithinDay, agentPrs',
    ),
  );
});

test('unsupportedStatisticIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ statistic: 'mean' }), now);

  await expect(result).rejects.toThrow(
    new UsageError('Metric "prsMerged" does not support statistic "mean". Allowed: total'),
  );
});

test('unsupportedPeriodIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ period: 'hourly' }), now);

  await expect(result).rejects.toThrow(
    new UsageError('Unsupported period "hourly". Allowed: daily, weekly, monthly, yearly, sprint, overall'),
  );
});

test('malformedDateIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ since: '2026-1-1' }), now);

  await expect(result).rejects.toThrow(new UsageError('Invalid date "2026-1-1". Use YYYY-MM-DD'));
});

test('impossibleDateIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ until: '2026-02-30' }), now);

  await expect(result).rejects.toThrow(new UsageError('Invalid date "2026-02-30". Use YYYY-MM-DD'));
});

test('sinceAfterUntilIsAUsageError', async () => {
  const ports = portsWith();

  const result = queryMetric(ports, request({ since: '2026-03-02', until: '2026-03-01' }), now);

  await expect(result).rejects.toThrow('The first day 2026-03-02 is after the last day 2026-03-01');
});

test('listMetricsDescribesRegisteredMetricsWithTheirStatistics', () => {
  const metrics = listMetrics();

  expect(metrics).toEqual(REGISTERED_METRICS);
});

test('dataErrorIsNotAUsageErrorSoExitCodesCanDiffer', () => {
  const error = new DataError('gh missing');

  expect(error instanceof UsageError).toBe(false);
});

test('usageMistakeIsReportedBeforeTheRepositoryIsLookedUp', async () => {
  const ports = { ...portsWith(), repositories: { find: () => Promise.reject(new DataError('not a repository')) } };

  const result = queryMetric(ports, request({ metric: 'nope' }), now);

  await expect(result).rejects.toThrow(UsageError);
});

test('unmergedPullRequestsAreNotCountedInRangeQueries', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [{ ...record(1), state: 'notMerged' }]);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };

  const result = await queryMetric(
    ports,
    request({ period: 'overall', since: '2026-01-01', until: '2026-01-31' }),
    now,
  );

  expect(result.rows[0]?.value).toBe(0);
});

test('theDayPeriodIsAcceptedOverMoreThanTwelveMonths', async () => {
  const result = await queryMetric(
    portsWith(),
    request({ period: 'daily', since: '2025-03-01', until: '2026-03-20' }),
    now,
  );

  expect(result.rows.length).toBeGreaterThan(365);
});
