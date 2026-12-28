import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { UsageError, parseWorkSchedule } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const mondayToFriday = parseWorkSchedule({ days: 'mon-fri', timeZone: 'UTC' });

function mergedAt(timestamp: string, number = 1, additions = 1): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: timestamp,
    additions,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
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

function request(overrides: Partial<MetricRequest> = {}): MetricRequest {
  const defaults = {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'daily',
    since: '2026-03-06',
    until: '2026-03-09',
  };
  return { ...defaults, workSchedule: mondayToFriday, ...overrides };
}

async function countsOf(overrides: Partial<MetricRequest>, ...timestamps: string[]): Promise<[string, number][]> {
  const pullRequests = timestamps.map((timestamp, index) => mergedAt(timestamp, index + 1));
  const result = await queryMetric(portsWith(...pullRequests), request(overrides), now);
  return result.rows.map((row) => [row.period, row.n]);
}

test('weekendMergesCountOnTheFridayBefore', async () => {
  const counts = await countsOf({}, '2026-03-07T10:00:00Z', '2026-03-08T23:59:59Z', '2026-03-09T00:00:00Z');

  expect(counts).toEqual([
    ['2026-03-06', 2],
    ['2026-03-09', 1],
  ]);
});

test('onlyTheNonWorkingDaysOfTheScheduleAreSkipped', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon,wed,fri', timeZone: 'UTC' });

  const counts = await countsOf({ workSchedule, until: '2026-03-11' }, '2026-03-10T10:00:00Z');

  expect(counts).toEqual([
    ['2026-03-06', 0],
    ['2026-03-09', 1],
    ['2026-03-11', 0],
  ]);
});

test('withoutAWorkScheduleEveryDayHasARow', async () => {
  const counts = await countsOf({ workSchedule: undefined }, '2026-03-07T10:00:00Z');

  expect(counts).toEqual([
    ['2026-03-06', 0],
    ['2026-03-07', 1],
    ['2026-03-08', 0],
    ['2026-03-09', 0],
  ]);
});

test('mergesBeforeTheFirstWorkingDayOfTheRangeCountOnIt', async () => {
  const counts = await countsOf({ since: '2026-03-07' }, '2026-03-07T10:00:00Z', '2026-03-08T10:00:00Z');

  expect(counts).toEqual([['2026-03-09', 2]]);
});

test('mergesAfterTheLastWorkingDayOfTheRangeCountOnIt', async () => {
  const counts = await countsOf({ until: '2026-03-08' }, '2026-03-08T10:00:00Z');

  expect(counts).toEqual([['2026-03-06', 1]]);
});

test('aMergeOutsideWorkingHoursStaysOnItsWorkingDay', async () => {
  const counts = await countsOf({ since: '2026-03-09', until: '2026-03-10' }, '2026-03-10T03:00:00Z');

  expect(counts).toEqual([
    ['2026-03-09', 0],
    ['2026-03-10', 1],
  ]);
});

test('aWeekendMergeStaysInItsWeek', async () => {
  const counts = await countsOf({ period: 'weekly' }, '2026-03-08T10:00:00Z');

  expect(counts).toEqual([
    ['2026-03-02', 1],
    ['2026-03-09', 0],
  ]);
});

test('aFridayIsNotInProgressDuringTheWeekend', async () => {
  const saturday = new Date('2026-03-07T10:00:00Z');

  const result = await queryMetric(portsWith(), request({ until: '2026-03-07' }), saturday);

  expect(result.rows).toEqual([{ period: '2026-03-06', n: 0, value: 0 }]);
});

test('aMetricRangeWithoutAWorkingDayIsAUsageError', async () => {
  const query = queryMetric(portsWith(), request({ since: '2026-03-07', until: '2026-03-08' }), now);

  await expect(query).rejects.toThrow(new UsageError('The day period needs a range with at least one working day'));
});

test('aDashboardRangeWithoutAWorkingDayIsAUsageError', async () => {
  const query = readPullRequests(portsWith(), request({ since: '2026-03-07', until: '2026-03-08' }), now);

  await expect(query).rejects.toThrow(new UsageError('The day period needs a range with at least one working day'));
});

test('aWorkingDayIsSummarisedOverEveryPrCountedOnIt', async () => {
  const days = ['06', '06', '07', '07', '08'];
  const ports = portsWith(...days.map((day, index) => mergedAt(`2026-03-${day}T10:00:00Z`, index + 1, index + 1)));

  const dashboard = await readPullRequests(ports, request(), now);

  expect(dashboard.metrics.find((metric) => metric.id === 'prSize')?.rows).toEqual([
    { period: '2026-03-06', since: '2026-03-06', until: '2026-03-08', n: 5, values: { median: 3, p90: 5 } },
    {
      period: '2026-03-09',
      since: '2026-03-09',
      until: '2026-03-09',
      n: 0,
      values: {},
      lowSample: true,
    },
  ]);
});

test('regroupingDaysLeavesTheSingleValueAndNUnchanged', async () => {
  const ports = portsWith(
    mergedAt('2026-03-03T10:00:00Z', 1),
    mergedAt('2026-03-07T10:00:00Z', 2),
    mergedAt('2026-03-08T10:00:00Z', 3),
  );

  const grouped = await readPullRequests(ports, request(), now);
  const everyDay = await readPullRequests(ports, request({ workSchedule: undefined }), now);

  expect({ n: grouped.n, singleValue: grouped.metrics[0]?.singleValue }).toEqual({
    n: everyDay.n,
    singleValue: everyDay.metrics[0]?.singleValue,
  });
});
