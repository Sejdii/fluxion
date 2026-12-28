import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type FetchedPullRequest,
  type MetricRequest,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { UsageError, parseWorkSchedule } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { now, portsOf, pullRequest, repository } from '#test/domain/features/query-metric/agent-fixtures.ts';

const other: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const MONDAY = Date.parse('2026-03-02T09:00:00Z');
const MS_PER_HOUR = 60 * 60 * 1000;
const EMPTY = { n: 0, waiting: {}, total: {}, lowSample: true };

const after = (hours: number) => new Date(MONDAY + hours * MS_PER_HOUR).toISOString();

interface Shape {
  lines?: number;
  waiting?: number;
  total?: number;
  by?: string;
}

function merged({ lines = 10, waiting, total = 10, by = 'bob' }: Shape = {}): FetchedPullRequest {
  const comments = waiting === undefined ? [] : [{ actor: new Account(by, false), at: after(waiting) }];
  return pullRequest({ createdAt: after(0), mergedAt: after(total), additions: lines, comments });
}

const request: MetricRequest = {
  family: 'pr',
  metric: 'prSize',
  statistic: 'reviewTime',
  period: 'overall',
  since: '2026-03-01',
  until: '2026-03-20',
};

async function binsOf(pullRequests: FetchedPullRequest[], overrides: Partial<MetricRequest> = {}) {
  const result = await queryMetric(portsOf(pullRequests), { ...request, ...overrides }, now);
  return result.reviewTimeBySize?.bins;
}

test('eachBinHasItsCountWithTheMedianAndP90OfBothDurations', async () => {
  const five = [1, 2, 3, 4, 5].map((hours) => merged({ waiting: hours, total: hours * 2 }));

  const result = await queryMetric(portsOf(five), request, now);

  expect(result).toEqual({
    range: { since: '2026-03-01', until: '2026-03-20' },
    unit: 'hours',
    rows: [],
    reviewTimeBySize: {
      n: 5,
      bins: [
        { lower: 0, upper: 50, n: 5, waiting: { median: 3, p90: 5 }, total: { median: 6, p90: 10 } },
        { lower: 50, upper: 200, ...EMPTY },
        { lower: 200, upper: 500, ...EMPTY },
        { lower: 500, upper: 1000, ...EMPTY },
        { lower: 1000, ...EMPTY },
      ],
    },
  });
});

test('eachBinStartsAtItsLowerEdgeAndStopsBeforeTheNextOne', async () => {
  const sizes = [0, 49, 50, 199, 200, 499, 500, 999, 1000];

  const bins = await binsOf(sizes.map((lines) => merged({ lines })));

  expect(bins?.map((bin) => bin.n)).toEqual([2, 2, 2, 2, 1]);
});

test('prSizeIsLinesAddedPlusLinesDeleted', async () => {
  const bins = await binsOf([{ ...merged({ lines: 30 }), deletions: 25 }]);

  expect(bins?.map((bin) => bin.n)).toEqual([0, 1, 0, 0, 0]);
});

test('aSmallBinIsFlaggedWithItsMediansAndNoP90', async () => {
  const bins = await binsOf([merged({ waiting: 1, total: 4 }), merged({ waiting: 3, total: 8 })]);

  expect(bins?.[0]).toMatchObject({
    n: 2,
    waiting: { median: 2 },
    total: { median: 6 },
    lowSample: true,
  });
});

test('binsPoolEverySelectedRepository', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [merged()]);
  source.set(other, [merged(), merged()]);
  const ports = {
    publicHolidays: new InMemoryPublicHolidays(),
    pullRequests: source,
    repositories: new InMemoryRepositoryFinder(repository, other),
  };

  const result = await queryMetric(ports, request, now);

  expect(result.reviewTimeBySize?.n).toBe(3);
});

test('aPullRequestWithNoHumanResponseWaitsUntilItsMerge', async () => {
  const bins = await binsOf([merged({ total: 7 })]);

  expect(bins?.[0]).toMatchObject({ waiting: { median: 7 }, total: { median: 7 } });
});

test('anAgentResponseIsNotAHumanOne', async () => {
  const bins = await binsOf([merged({ waiting: 1, total: 7, by: 'claude' })]);

  expect(bins?.[0]).toMatchObject({ waiting: { median: 7 } });
});

test('includeAgentsCountsAnAgentResponseAndLeavesTheSizeAlone', async () => {
  const bins = await binsOf([merged({ waiting: 1, total: 7, by: 'claude' })], { options: { includeAgents: true } });

  expect(bins?.[0]).toMatchObject({ n: 1, waiting: { median: 1 }, total: { median: 7 } });
});

test('theWorkScheduleMeasuresBothDurationsInWorkingTime', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const bins = await binsOf([merged({ waiting: 24, total: 48 })], { workSchedule });

  expect(bins?.[0]).toMatchObject({ waiting: { median: 8 }, total: { median: 16 } });
});

test('anyOtherPeriodIsAUsageErrorNamingOverall', async () => {
  const result = binsOf([], { period: 'monthly' });

  await expect(result).rejects.toThrow(
    new UsageError('Statistic "reviewTime" works only with the "overall" period, got "monthly"'),
  );
});

test('noOtherMetricHasReviewTimeBySize', async () => {
  const result = binsOf([], { metric: 'reviewers' });

  await expect(result).rejects.toThrow(
    new UsageError('Metric "reviewers" does not support statistic "reviewTime". Allowed: median, p90'),
  );
});

test('prSizeItselfNeedsNoAgentList', async () => {
  const agentList = { get: () => Promise.reject(new Error('unreadable agent list')) };
  const ports = { ...portsOf([merged()]), agentList };

  const result = await queryMetric(ports, { ...request, statistic: 'median' }, now);

  expect(result.rows).toMatchObject([{ value: 10 }]);
});
