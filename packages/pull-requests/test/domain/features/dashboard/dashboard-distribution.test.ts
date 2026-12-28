import { InMemoryPublicHolidays } from '@fluxion/insight';
import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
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

async function metricsFor(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
  return (await readPullRequests(ports, request, now)).metrics;
}

async function distributionFor(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  return panelOf(
    (await metricsFor(pullRequests, overrides)).find((metric) => metric.id === 'reviewWaitingTime'),
    'distribution',
  )?.distribution;
}

test('reviewWaitingTimeSpreadsTheMergedPullRequestsOfTheRangeAcrossSevenBins', async () => {
  const distribution = await distributionFor(prsWaiting(0.5, 2, 2, 6, 12, 30, 72, 72, 200));

  expect(distribution).toEqual({
    n: 9,
    bins: [
      { lower: 0, upper: 1, count: 1 },
      { lower: 1, upper: 4, count: 2 },
      { lower: 4, upper: 8, count: 1 },
      { lower: 8, upper: 24, count: 1 },
      { lower: 24, upper: 48, count: 1 },
      { lower: 48, upper: 120, count: 2 },
      { lower: 120, count: 1 },
    ],
  });
});

test('aWaitExactlyOnABinEdgeFallsInTheBinThatStartsAtThatEdge', async () => {
  const distribution = await distributionFor(prsWaiting(0, 1, 4, 8, 24, 48, 120));

  expect(distribution?.bins.map((bin) => bin.count)).toEqual([1, 1, 1, 1, 1, 1, 1]);
});

test('withAWorkScheduleTheBinsCountWorkingTimeWaits', async () => {
  const fridayToMonday = {
    ...pullRequestWaiting(0, 1),
    createdAt: '2026-02-06T15:00:00Z',
    mergedAt: '2026-02-09T10:00:00Z',
  };
  const workSchedule = parseWorkSchedule({ hours: '09:00-17:00', timeZone: 'UTC' });

  const distribution = await distributionFor([fridayToMonday], { workSchedule });

  expect(distribution?.bins.map((bin) => bin.count)).toEqual([0, 1, 0, 0, 0, 0]);
});

function edgesOf(distribution: { bins: { lower: number; upper?: number }[] } | undefined) {
  return distribution?.bins.map(({ lower, upper }) => [lower, upper]);
}

test('withANineToFiveScheduleTheDayEdgesAreWorkingDaysOfEightHours', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:00-17:00', timeZone: 'UTC' });

  const distribution = await distributionFor(prsWaiting(2), { workSchedule });

  expect(edgesOf(distribution)).toEqual([
    [0, 1],
    [1, 4],
    [4, 8],
    [8, 16],
    [16, 40],
    [40, undefined],
  ]);
});

test('withASevenHourScheduleTheHourEdgesAtOrAboveOneWorkingDayAreDropped', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:00-16:00', timeZone: 'UTC' });

  const distribution = await distributionFor(prsWaiting(2), { workSchedule });

  expect(edgesOf(distribution)).toEqual([
    [0, 1],
    [1, 4],
    [4, 7],
    [7, 14],
    [14, 35],
    [35, undefined],
  ]);
});

test('withAShortWorkingDayEveryHourEdgeNotBelowItIsDropped', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:00-12:00', timeZone: 'UTC' });

  const distribution = await distributionFor(prsWaiting(2), { workSchedule });

  expect(edgesOf(distribution)).toEqual([
    [0, 1],
    [1, 3],
    [3, 6],
    [6, 15],
    [15, undefined],
  ]);
});

test('withoutAWorkScheduleTheDayEdgesStayTwentyFourHours', async () => {
  const distribution = await distributionFor(prsWaiting(2));

  expect(edgesOf(distribution)).toEqual([
    [0, 1],
    [1, 4],
    [4, 8],
    [8, 24],
    [24, 48],
    [48, 120],
    [120, undefined],
  ]);
});

test('onlyReviewWaitingTimeCarriesADistribution', async () => {
  const metrics = await metricsFor(prsWaiting(2));

  expect(metrics.filter((metric) => panelOf(metric, 'distribution')).map((metric) => metric.id)).toEqual([
    'reviewWaitingTime',
  ]);
});

test('aRangeWithFewerThanFiveMergedPullRequestsIsALowSample', async () => {
  const distribution = await distributionFor(prsWaiting(2, 30));

  expect(distribution).toMatchObject({ n: 2, lowSample: true });
});

test('aLowSampleRangeStillHasItsBins', async () => {
  const distribution = await distributionFor(prsWaiting(2, 30));

  expect(distribution?.bins.map((bin) => bin.count)).toEqual([0, 1, 0, 0, 1, 0, 0]);
});

test('aRangeWithFiveMergedPullRequestsIsNotALowSample', async () => {
  const distribution = await distributionFor(prsWaiting(1, 2, 3, 4, 5));

  expect(distribution).not.toHaveProperty('lowSample');
});

test('theDistributionStaysOutOfTheRowsAndTheSingleValue', async () => {
  const waiting = (await metricsFor(prsWaiting(2, 6))).find((metric) => metric.id === 'reviewWaitingTime');

  expect(
    [waiting?.singleValue, ...(waiting?.rows ?? [])].filter((summary) => summary && 'distribution' in summary),
  ).toEqual([]);
});
