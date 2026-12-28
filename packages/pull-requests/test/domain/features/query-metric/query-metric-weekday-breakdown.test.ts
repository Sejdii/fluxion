import { expect, test } from 'vitest';
import { Account, InMemoryRepositoryFinder, type FetchedPullRequest, type MetricRequest } from '#src/domain/index.ts';
import { InMemoryPublicHolidays, UsageError } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { now, portsOf, pullRequest } from '#test/domain/features/query-metric/agent-fixtures.ts';
import { hostWide, oldWeb, sourceWith, web } from '#test/domain/repositories/migration-fixtures.ts';

const MS_PER_HOUR = 60 * 60 * 1000;
const A_MONDAY = '2026-03-02T09:00:00Z';

interface Shape {
  ready?: string;
  waiting?: number;
  by?: string;
}

function merged({ ready = A_MONDAY, waiting = 1, by = 'bob' }: Shape = {}): FetchedPullRequest {
  const after = (hours: number) => new Date(Date.parse(ready) + hours * MS_PER_HOUR).toISOString();
  const comments = [{ actor: new Account(by, false), at: after(waiting) }];
  return pullRequest({ createdAt: ready, mergedAt: after(waiting + 1), comments });
}

const request: MetricRequest = {
  family: 'pr',
  metric: 'reviewWaitingTime',
  statistic: 'weekdays',
  period: 'overall',
  since: '2026-03-01',
  until: '2026-03-20',
};

async function breakdownOf(pullRequests: FetchedPullRequest[], overrides: Partial<MetricRequest> = {}) {
  const result = await queryMetric(portsOf(pullRequests), { ...request, ...overrides }, now);
  return result.weekdayBreakdown;
}

async function countsOf(pullRequests: FetchedPullRequest[], overrides: Partial<MetricRequest> = {}) {
  const breakdown = await breakdownOf(pullRequests, overrides);
  return Object.fromEntries(breakdown?.days.map(({ weekday, n }) => [weekday, n]) ?? []);
}

test('allSevenDaysAreListedMondayFirstWithoutAWorkSchedule', async () => {
  const result = await queryMetric(portsOf([]), request, now);

  const empty = { n: 0, lowSample: true };
  expect(result).toEqual({
    range: { since: '2026-03-01', until: '2026-03-20' },
    unit: 'hours',
    rows: [],
    weekdayBreakdown: {
      n: 0,
      days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((weekday) => ({ weekday, ...empty })),
    },
  });
});

test('eachWeekdayHasItsCountMedianAndP90', async () => {
  const breakdown = await breakdownOf([1, 2, 3, 4, 5].map((waiting) => merged({ waiting })));

  expect(breakdown?.days[0]).toEqual({ weekday: 'mon', n: 5, median: 3, p90: 5 });
});

test('aWeekdayWithFewerThanFiveIsALowSampleWithNoP90', async () => {
  const breakdown = await breakdownOf([1, 3].map((waiting) => merged({ waiting })));

  expect(breakdown?.days[0]).toEqual({ weekday: 'mon', n: 2, median: 2, lowSample: true });
});

test('aPullRequestBelongsToTheWeekdayItBecameReadyForReviewNotCreatedOrMerged', async () => {
  const drafted = {
    ...merged({ waiting: 40 }),
    draftEvents: [{ kind: 'ready_for_review' as const, at: '2026-03-03T09:00:00Z' }],
  };

  const counts = await countsOf([drafted]);

  expect(counts).toMatchObject({ mon: 0, tue: 1, wed: 0 });
});

test('weekdaysAreReadInUtcWithoutAWorkSchedule', async () => {
  const counts = await countsOf([merged({ ready: '2026-03-02T23:30:00-02:00' })]);

  expect(counts).toMatchObject({ mon: 0, tue: 1 });
});

const workSchedule = { days: ['mon', 'tue'] as ('mon' | 'tue')[], start: '09:00', end: '17:00', timeZone: 'UTC' };

test('onlyWorkingWeekdaysAreListedWithAWorkSchedule', async () => {
  const counts = await countsOf([], { workSchedule });

  expect(Object.keys(counts)).toEqual(['mon', 'tue']);
});

test('weekdaysAreReadInTheWorkScheduleTimeZone', async () => {
  const counts = await countsOf([merged({ ready: '2026-03-02T23:30:00Z' })], {
    workSchedule: { ...workSchedule, timeZone: 'Europe/Warsaw' },
  });

  expect(counts).toEqual({ mon: 0, tue: 1 });
});

test('aPullRequestReadyOnANonWorkingDayOrHolidayIsLeftOutAndCounted', async () => {
  const pullRequests = ['2026-03-02', '2026-03-07', '2026-03-09'].map((date) => merged({ ready: `${date}T09:00:00Z` }));

  const breakdown = await breakdownOf(pullRequests, {
    workSchedule: { ...workSchedule, holidays: ['2026-03-09'] },
  });

  expect(breakdown).toMatchObject({ n: 3, nonWorking: 2, days: [{ weekday: 'mon', n: 1 }, { n: 0 }] });
});

test('aPullRequestReadyOutsideWorkingHoursCountsOnItsDay', async () => {
  const counts = await countsOf([merged({ ready: '2026-03-02T22:00:00Z' })], { workSchedule });

  expect(counts).toEqual({ mon: 1, tue: 0 });
});

test('theWorkScheduleMeasuresDurationsInWorkingTime', async () => {
  const breakdown = await breakdownOf([merged({ waiting: 24 })], { workSchedule });

  expect(breakdown?.days[0]).toMatchObject({ median: 8 });
});

test('anAgentResponseIsNotAHumanOneUnlessAgentsAreIncluded', async () => {
  const pullRequests = [{ ...merged({ waiting: 1, by: 'claude' }), mergedAt: '2026-03-02T16:00:00Z' }];

  const without = await breakdownOf(pullRequests);
  const included = await breakdownOf(pullRequests, { options: { includeAgents: true } });

  expect([without?.days[0]?.median, included?.days[0]?.median]).toEqual([7, 1]);
});

test('anyOtherPeriodIsAUsageErrorNamingOverall', async () => {
  const result = breakdownOf([], { period: 'monthly' });

  await expect(result).rejects.toThrow(
    new UsageError('Statistic "weekdays" works only with the "overall" period, got "monthly"'),
  );
});

test('aMetricWithoutABreakdownRejectsWeekdays', async () => {
  const result = breakdownOf([], { metric: 'reviewers' });

  await expect(result).rejects.toThrow(
    new UsageError('Metric "reviewers" does not support statistic "weekdays". Allowed: median, p90'),
  );
});

test('aRangeWithMissingMigratedHistoryIsFlaggedAsPartial', async () => {
  const ports = {
    pullRequests: sourceWith([oldWeb, []], [web, []]),
    repositories: new InMemoryRepositoryFinder(web),
    publicHolidays: new InMemoryPublicHolidays(),
    migrations: [hostWide],
  };

  const result = await queryMetric(ports, request, now);

  expect(result.weekdayBreakdown?.partial).toBe(true);
});
