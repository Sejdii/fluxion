import { finding, portsOver } from '#test/domain/repository-ports.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { Account, type Migration, type PullRequestActivity, type RepositoryRef } from '#src/domain/index.ts';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { sourceOf } from '#test/domain/repository-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const fromMidFebruary: Migration = { repository, from: '2025-02-15' };
const NO_ACTIVITY = { draftEvents: [], comments: [], reviewComments: [], reviews: [] };

function merged(day: string, count: number, additions: number): PullRequestActivity[] {
  return Array.from({ length: count }, (_, number) => ({
    number,
    author: new Account('ann', false),
    createdAt: '2024-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: `${day}T10:00:00Z`,
    additions,
    deletions: 0,
    ...NO_ACTIVITY,
  }));
}

function monthly(sizes: number[], day = '10'): PullRequestActivity[] {
  return sizes.flatMap((size, index) => merged(`2025-${String(index + 1).padStart(2, '0')}-${day}`, 5, size));
}

async function trendOf(
  metricId: string,
  pullRequests: PullRequestActivity[],
  overrides: Partial<DashboardRequest> = {},
  { at = now, migrations = [] }: { at?: Date; migrations?: Migration[] } = {},
) {
  const source = sourceOf([repository, pullRequests]);
  const ports = portsOver(portsOver({ pullRequests: source, repositories: finding(repository), migrations }));
  const request = { family: 'pr', period: 'monthly', since: '2025-01-01', until: '2025-12-31', ...overrides };
  const dashboard = await readPullRequests(ports, request, at);
  return dashboard.metrics.find((metric) => metric.id === metricId)?.trend;
}

test('aSteadyRiseReadsAsRisingByThePercentBetweenTheEnds', async () => {
  const trend = await trendOf('prSize', monthly([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]));

  expect(trend).toMatchObject({
    verdict: 'rising',
    percent: 82,
    first: { periods: ['2025-01', '2025-02', '2025-03'], value: 11 },
    last: { periods: ['2025-10', '2025-11', '2025-12'], value: 20 },
  });
});

test('aFallInMergedPullRequestsReadsAsFalling', async () => {
  const trend = await trendOf(
    'prsMerged',
    [12, 12, 11, 11, 10, 10, 9, 9, 8, 8, 7, 6].flatMap((count, index) =>
      merged(`2025-${String(index + 1).padStart(2, '0')}-10`, count, 1),
    ),
  );

  expect(trend).toMatchObject({ verdict: 'falling', percent: -42, first: { value: 12 }, last: { value: 7 } });
});

test('aChangeUnderTenPercentBetweenTheEndsReadsAsSteady', async () => {
  const trend = await trendOf('prSize', monthly([20, 20, 21, 30, 10, 25, 15, 20, 20, 21, 22, 21]));

  expect(trend).toMatchObject({ verdict: 'steady', percent: 5 });
});

test('endsThatDifferOnlyByNoiseReadAsNoClearTrend', async () => {
  const trend = await trendOf('prSize', monthly([10, 30, 12, 28, 11, 29, 13, 27, 12, 30, 11, 31]));

  expect(trend).toMatchObject({ verdict: 'noClearTrend', percent: 150 });
});

test('aTrendNeedsSixUsablePeriods', async () => {
  const trend = await trendOf('prSize', monthly([10, 11, 12, 13, 14]), { until: '2025-05-31' });

  expect(trend).toMatchObject({ verdict: 'notEnoughPeriods', usable: 5, needed: 6 });
});

test('thePeriodInProgressIsLeftOut', async () => {
  const pullRequests = [...monthly([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]), ...merged('2025-12-01', 5, 100)];

  const trend = await trendOf('prSize', pullRequests, {}, { at: new Date('2025-12-02T10:00:00Z') });

  expect(trend).toMatchObject({ last: { periods: ['2025-09', '2025-10', '2025-11'] } });
});

test('lowSamplePeriodsAreLeftOut', async () => {
  const pullRequests = monthly([10, 100, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]).filter(
    (_, index) => index < 5 || index > 6,
  );

  const trend = await trendOf('prSize', pullRequests);

  expect(trend).toMatchObject({ first: { periods: ['2025-01', '2025-03', '2025-04'] } });
});

test('aPeriodWithMigrationGapDaysIsLeftOutOfATotal', async () => {
  const trend = await trendOf(
    'prsMerged',
    monthly([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
    {},
    { migrations: [fromMidFebruary] },
  );

  expect(trend).toMatchObject({ first: { periods: ['2025-03', '2025-04', '2025-05'] } });
});

test('aPeriodWithMigrationGapDaysStillCountsForAMedian', async () => {
  const trend = await trendOf(
    'prSize',
    monthly([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], '20'),
    {},
    { migrations: [fromMidFebruary] },
  );

  expect(trend).toMatchObject({ first: { periods: ['2025-02', '2025-03', '2025-04'] } });
});

function weekly(weeks: number): PullRequestActivity[] {
  return Array.from({ length: weeks }, (_, index) =>
    merged(new Date(Date.UTC(2025, 0, 7 + index * 7)).toISOString().slice(0, 10), 5, 10 + index),
  ).flat();
}

test('eachEndIsAThirdOfTheUsablePeriods', async () => {
  const trend = await trendOf('prSize', weekly(13), { period: 'weekly', since: '2025-01-06', until: '2025-04-06' });

  expect(trend).toMatchObject({ first: { periods: ['2025-01-06', '2025-01-13', '2025-01-20', '2025-01-27'] } });
});

test('eachEndIsAtMostEightWeeks', async () => {
  const trend = await trendOf('prSize', weekly(30), { period: 'weekly', since: '2025-01-06', until: '2025-08-03' });

  expect(trend).toMatchObject({
    last: {
      periods: [
        '2025-06-09',
        '2025-06-16',
        '2025-06-23',
        '2025-06-30',
        '2025-07-07',
        '2025-07-14',
        '2025-07-21',
        '2025-07-28',
      ],
    },
  });
});

test('anOverallPeriodHasNotEnoughPeriodsForATrend', async () => {
  const trend = await trendOf('prSize', monthly([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]), {
    period: 'overall',
  });

  expect(trend).toMatchObject({ verdict: 'notEnoughPeriods', usable: 1, needed: 6 });
});

test('aStartAtZeroGivesNoPercent', async () => {
  const trend = await trendOf('comments', monthly([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]));

  expect(trend).toMatchObject({ verdict: 'steady', first: { value: 0 }, last: { value: 0 } });
  expect(trend).not.toHaveProperty('percent');
});

function mergedPerMonth(counts: number[]): PullRequestActivity[] {
  return counts.flatMap((count, index) => merged(`2025-${String(index + 1).padStart(2, '0')}-10`, count, 1));
}

test('aRiseFromZeroIsDecidedByTheTestAlone', async () => {
  const trend = await trendOf('prsMerged', mergedPerMonth([0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]));

  expect(trend).toMatchObject({ verdict: 'rising', first: { value: 0 }, last: { value: 7 } });
  expect(trend).not.toHaveProperty('percent');
});

test('aClearTrendCarriesALineFittedFromTheFirstToTheLastUsablePeriod', async () => {
  const trend = await trendOf('prSize', monthly([10, 11, 12, 13, 40, 15, 16, 17, 18, 19, 20, 21]));

  expect(trend).toMatchObject({
    fit: { from: { period: '2025-01', value: 10 }, to: { period: '2025-12', value: 21 } },
  });
});

test('aTrendThatIsNotClearCarriesNoFittedLine', async () => {
  const trend = await trendOf('prSize', monthly([10, 30, 12, 28, 11, 29, 13, 27, 12, 30, 11, 31]));

  expect(trend).not.toHaveProperty('fit');
});

test('theFittedLineNeverGoesBelowZero', async () => {
  const trend = await trendOf('prsMerged', mergedPerMonth([20, 18, 16, 14, 12, 10, 8, 6, 4, 2, 0, 0]));

  expect(trend).toMatchObject({ fit: { to: { period: '2025-12', value: 0 } } });
});

test('theSmoothedLineIsAMedianOverThreeMonthsAroundEachPeriod', async () => {
  const trend = await trendOf('prSize', monthly([10, 30, 12, 14, 16, 40, 18, 20, 22, 24, 26, 28]));

  expect(trend?.smoothed.map(({ value }) => value)).toEqual([20, 12, 14, 14, 16, 18, 20, 20, 22, 24, 26, 27]);
});

test('theSmoothedLineSkipsThePeriodInProgress', async () => {
  const trend = await trendOf(
    'prSize',
    monthly([10, 11, 12]),
    { until: '2025-03-31' },
    { at: new Date('2025-03-20T10:00:00Z') },
  );

  expect(trend?.smoothed).toEqual([
    { period: '2025-01', value: 10.5 },
    { period: '2025-02', value: 10.5 },
  ]);
});

test('eachCalendarQuarterIsAStepAtTheMedianOfItsPeriods', async () => {
  const trend = await trendOf('prSize', monthly([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]));

  expect(trend?.steps).toEqual([
    { periods: ['2025-01', '2025-02', '2025-03'], value: 11 },
    { periods: ['2025-04', '2025-05', '2025-06'], value: 14 },
    { periods: ['2025-07', '2025-08', '2025-09'], value: 17 },
    { periods: ['2025-10', '2025-11', '2025-12'], value: 20 },
  ]);
});

test('aQuarterWithoutUsablePeriodsHasNoStep', async () => {
  const trend = await trendOf(
    'prSize',
    monthly([10, 11, 12, 13]),
    { until: '2025-04-30' },
    { at: new Date('2025-04-20T10:00:00Z') },
  );

  expect(trend?.steps).toEqual([{ periods: ['2025-01', '2025-02', '2025-03'], value: 11 }]);
});

test('weeksBelongToTheQuarterTheyStartIn', async () => {
  const trend = await trendOf('prSize', weekly(16), { period: 'weekly', since: '2025-01-06', until: '2025-04-27' });

  expect(trend?.steps.map((step) => step.periods.length)).toEqual([13, 3]);
});

test('yearsHaveNoQuarterSteps', async () => {
  const trend = await trendOf('prsMerged', mergedPerMonth([1, 2]), {
    period: 'yearly',
    since: '2023-01-01',
    until: '2025-12-31',
  });

  expect(trend?.steps).toEqual([]);
});

test('theDashboardNamesThePeriodItsTrendsAreCountedIn', async () => {
  const source = sourceOf();
  const ports = portsOver(portsOver({ pullRequests: source, repositories: finding(repository) }));

  const dashboard = await readPullRequests(
    ports,
    { family: 'pr', period: 'weekly', since: '2025-01-06', until: '2025-04-06' },
    now,
  );

  expect(dashboard.period).toBe('weekly');
});

test('aChangeJustUnderTenPercentIsSteadyBeforeRounding', async () => {
  const trend = await trendOf('prSize', monthly([200, 200, 200, 205, 210, 205, 210, 215, 212, 219, 219, 219]));

  expect(trend).toMatchObject({ verdict: 'steady', percent: 10 });
});

test('theSmoothedLineIsAMedianOverThreeSprintsAroundEachPeriod', async () => {
  const pullRequests = [
    ...merged('2025-01-07', 5, 10),
    ...merged('2025-01-21', 5, 30),
    ...merged('2025-02-04', 5, 12),
    ...merged('2025-02-18', 5, 14),
  ];

  const trend = await trendOf('prSize', pullRequests, {
    period: 'sprint',
    sprint: { start: '2025-01-06', end: '2025-01-19' },
    since: '2025-01-06',
    until: '2025-03-02',
  });

  expect(trend?.smoothed.map(({ value }) => value)).toEqual([20, 12, 14, 13]);
});
