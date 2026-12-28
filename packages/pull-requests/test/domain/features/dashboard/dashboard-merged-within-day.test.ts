import { InMemoryPublicHolidays } from '@fluxion/insight';
import { panelOf as metricPanelOf } from '#test/domain/metric-panel.ts';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { parseWorkSchedule } from '@fluxion/insight';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const HOUR_MS = 3_600_000;
const QUICK = 5;
const SLOW = 26;

function pullRequest(number: number, mergedAt: string, hours: number): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(Date.parse(mergedAt) - hours * HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function month(prefix: string, quick: number, slow: number, first = 1): PullRequestActivity[] {
  return Array.from({ length: quick + slow }, (_, index) =>
    pullRequest(first + index, `${prefix}-10T12:00:00Z`, index < quick ? QUICK : SLOW),
  );
}

async function dashboardOf(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
  return readPullRequests(ports, { period: 'monthly', since: '2026-01-01', until: '2026-03-20', ...overrides }, now);
}

async function panelOf(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const dashboard = await dashboardOf(pullRequests, overrides);
  return metricPanelOf(
    dashboard.metrics.find((metric) => metric.id === 'totalReviewTime'),
    'share',
  )?.share;
}

test('mergedWithinDayIsAPanelOfTotalReviewTimeAndNotAMetricOfItsOwn', async () => {
  const { metrics } = await dashboardOf(month('2026-02', 1, 1));

  expect(metrics.map((metric) => metric.id)).not.toContain('mergedWithinDay');
  expect(
    metricPanelOf(
      metrics.find((metric) => metric.id === 'totalReviewTime'),
      'share',
    )?.share.title,
  ).toBe('Merged within a day');
});

test('eachPeriodAndTheWholeRangeHaveTheShareAndTheCounts', async () => {
  const panel = await panelOf([...month('2026-01', 4, 1), ...month('2026-02', 1, 5, 10)]);

  expect(panel?.rows.map(({ n, part, values }) => ({ n, part, share: values['share'] }))).toEqual([
    { n: 5, part: 4, share: 80 },
    { n: 6, part: 1, share: 16.7 },
    { n: 0, part: 0, share: undefined },
  ]);
  expect(panel?.singleValue).toMatchObject({ n: 11, part: 5, values: { share: 45.5 } });
});

test('thePeriodInProgressIsMarked', async () => {
  const panel = await panelOf(month('2026-03', 1, 0));

  expect(panel?.rows.map((row) => row.inProgress)).toEqual([undefined, undefined, true]);
});

test('theShareFollowsTheWorkScheduleOfTheDashboard', async () => {
  const fridayToMonday = [pullRequest(1, '2026-02-09T14:00:00Z', 72)];
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '08:00-16:00', timeZone: 'UTC' });

  const clock = await panelOf(fridayToMonday);
  const working = await panelOf(fridayToMonday, { workSchedule });

  expect([clock?.singleValue.values.share, working?.singleValue.values.share]).toEqual([0, 100]);
});

test('aRisingShareIsFaster', async () => {
  const panel = await panelOf(month('2026-02', 1, 1));

  expect(panel?.presentation).toEqual({ preference: 'higher', words: ['faster', 'slower'] });
});

test('thePanelSaysWhichLimitItUses', async () => {
  const clock = await panelOf([]);
  const working = await panelOf([], {
    workSchedule: parseWorkSchedule({ days: 'mon-fri', hours: '08:00-15:30', timeZone: 'UTC' }),
  });

  expect(clock?.description).toBe('Share of merged PRs merged within 24 hours of being ready for review');
  expect(working?.description).toBe(
    'Share of merged PRs merged within one working day (7.5 hours of working time) of being ready for review',
  );
});

test('includeAgentsLeavesTheShareUnchanged', async () => {
  const pullRequests = month('2026-02', 3, 2);

  const without = await panelOf(pullRequests);
  const withAgents = await panelOf(pullRequests, { options: { includeAgents: true } });

  expect(withAgents).toEqual(without);
});

test('aLowSamplePeriodIsFlaggedAndLeftOutOfTheTrend', async () => {
  const panel = await panelOf([...month('2026-01', 1, 1), ...month('2026-02', 1, 1, 10)]);

  expect(panel?.rows.slice(0, 2).map((row) => row.lowSample)).toEqual([true, true]);
  expect(panel?.trend).toMatchObject({ verdict: 'notEnoughPeriods', usable: 0 });
});

test('theTrendFollowsTheShare', async () => {
  const pullRequests = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((quick) =>
    month(`2025-${String(quick).padStart(2, '0')}`, quick, 10 - quick, quick * 100),
  );

  const panel = await panelOf(pullRequests, { since: '2025-01-01', until: '2025-10-31' });

  expect(panel?.trend.verdict).toBe('rising');
});

test('aOneHourWorkingDayIsNamedInTheSingular', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '08:00-09:00', timeZone: 'UTC' });

  const panel = await panelOf([], { workSchedule });

  expect(panel?.description).toContain('(1 hour of working time)');
});
