import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { OptionNotAcceptedError, parseWorkSchedule } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const EIGHT_TO_FOUR = parseWorkSchedule({ days: 'mon-fri', hours: '08:00-16:00', timeZone: 'UTC' });

function pullRequest(createdAt: string, mergedAt: string, number = 1): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt,
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 1,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function queryShare(pullRequests: PullRequestActivity[], overrides: Partial<MetricRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
  const request = {
    family: 'pr',
    metric: 'mergedWithinDay',
    statistic: 'share',
    period: 'monthly',
    since: '2026-02-01',
    until: '2026-02-28',
    ...overrides,
  };
  return queryMetric(ports, request, now);
}

async function shareOf(pullRequests: PullRequestActivity[], overrides: Partial<MetricRequest> = {}) {
  return (await queryShare(pullRequests, overrides)).rows[0]?.value;
}

test('withoutAWorkScheduleTheLimitIs24HoursOfClockTime', async () => {
  const result = await queryShare([
    pullRequest('2026-02-10T08:00:00Z', '2026-02-10T13:00:00Z', 1),
    pullRequest('2026-02-10T08:00:00Z', '2026-02-11T10:00:00Z', 2),
  ]);

  expect(result.unit).toBe('share');
  expect(result.rows).toEqual([{ period: '2026-02', n: 2, value: 50, lowSample: true }]);
});

test('withAWorkScheduleTheLimitIsOneWorkingDayOfWorkingTime', async () => {
  const pullRequests = [
    pullRequest('2026-02-09T08:00:00Z', '2026-02-09T11:00:00Z', 1),
    pullRequest('2026-02-09T08:00:00Z', '2026-02-10T09:00:00Z', 2),
    pullRequest('2026-02-09T08:00:00Z', '2026-02-10T11:00:00Z', 3),
  ];

  expect(await shareOf(pullRequests, { workSchedule: EIGHT_TO_FOUR })).toBe(33.3);
});

test('aPullRequestThatTakesExactlyTheLimitCounts', async () => {
  expect(await shareOf([pullRequest('2026-02-10T08:00:00Z', '2026-02-11T08:00:00Z')])).toBe(100);
  expect(await shareOf([pullRequest('2026-02-10T08:00:00Z', '2026-02-11T08:00:01Z')])).toBe(0);
});

test('aPullRequestWithAHumanResponseCountsLikeOneWithout', async () => {
  const quick = pullRequest('2026-02-10T08:00:00Z', '2026-02-10T13:00:00Z', 1);
  const responded = {
    ...pullRequest('2026-02-10T08:00:00Z', '2026-02-10T13:00:00Z', 2),
    comments: [{ actor: new Account('bob', false), at: '2026-02-10T09:00:00Z' }],
  };

  expect(await shareOf([quick, responded])).toBe(100);
});

test('theLimitFollowsTheLengthOfTheWorkingDay', async () => {
  const longDay = parseWorkSchedule({ days: 'mon-fri', hours: '08:00-18:00', timeZone: 'UTC' });
  const shortDay = parseWorkSchedule({ days: 'mon-fri', hours: '08:00-14:00', timeZone: 'UTC' });
  const nineHours = [pullRequest('2026-02-09T08:00:00Z', '2026-02-09T17:00:00Z')];
  const sevenShortDayHours = [pullRequest('2026-02-09T08:00:00Z', '2026-02-10T09:00:00Z')];

  expect(await shareOf(nineHours, { workSchedule: longDay })).toBe(100);
  expect(await shareOf(sevenShortDayHours, { workSchedule: shortDay })).toBe(0);
});

test('crossingAWeekendDoesNotCountAgainstAPullRequest', async () => {
  const fridayToMonday = [pullRequest('2026-02-06T14:00:00Z', '2026-02-09T14:00:00Z')];

  expect(await shareOf(fridayToMonday, { workSchedule: EIGHT_TO_FOUR })).toBe(100);
});

test('aDraftIsMeasuredFromReadyForReview', async () => {
  const draft: PullRequestActivity = {
    ...pullRequest('2026-02-01T08:00:00Z', '2026-02-10T10:00:00Z'),
    draftEvents: [{ kind: 'ready_for_review', at: '2026-02-10T08:00:00Z' }],
  };

  expect(await shareOf([draft])).toBe(100);
});

test('aPeriodWithoutMergedPrsHasNoShare', async () => {
  const result = await queryShare([pullRequest('2026-01-10T08:00:00Z', '2026-01-10T09:00:00Z')], {
    since: '2026-01-01',
  });

  expect(result.rows.map(({ period, n, value }) => ({ period, n, value }))).toEqual([
    { period: '2026-01', n: 1, value: 100 },
    { period: '2026-02', n: 0 },
  ]);
});

test('itAcceptsNoMetricOptions', async () => {
  await expect(queryShare([], { options: { includeAgents: true } })).rejects.toThrow(OptionNotAcceptedError);
});
