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
const otherRepository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const now = new Date('2026-03-20T10:00:00Z');
const ann = new Account('ann', false);
const bob = new Account('bob', false);
const robot = new Account('robot', true);

function pullRequest(number: number, createdAt: string, mergedAt: string, rest = {}): PullRequestActivity {
  return {
    number,
    author: ann,
    createdAt,
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    ...rest,
  };
}

function reviewedBy(at: string, actor = bob) {
  return { comments: [{ actor, at }] };
}

async function mapFor(
  pullRequests: Map<RepositoryRef, PullRequestActivity[]>,
  overrides: Partial<DashboardRequest> = {},
) {
  const source = new InMemoryPullRequestSource();
  pullRequests.forEach((activity, ref) => source.set(ref, activity));
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(...pullRequests.keys()),
  };
  const request = { period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
  const dashboard = await readPullRequests(ports, request, now);
  return panelOf(
    dashboard.metrics.find((metric) => metric.id === 'totalReviewTime'),
    'review-time-map',
  )?.map;
}

function mapOf(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  return mapFor(new Map([[repository, pullRequests]]), overrides);
}

test('onlyTotalReviewTimeCarriesAReviewTimeMap', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z')]);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };

  const { metrics } = await readPullRequests(ports, { period: 'monthly' }, now);

  expect(metrics.filter((metric) => panelOf(metric, 'review-time-map')).map((metric) => metric.id)).toEqual([
    'totalReviewTime',
  ]);
});

test('everyMergedPullRequestOfTheRangeIsOnePoint', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z'),
    pullRequest(2, '2026-02-03T08:00:00Z', '2026-02-03T12:00:00Z'),
    pullRequest(3, '2026-01-03T08:00:00Z', '2026-01-03T12:00:00Z'),
  ]);

  expect(map?.points.map((point) => point.number)).toEqual([1, 2]);
});

test('waitingRunsToTheFirstHumanResponseAndCompletionFromThereToTheMerge', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T10:00:00Z')),
  ]);

  expect(map?.points[0]).toMatchObject({ waitingHours: 2, completionHours: 4, totalHours: 6 });
});

test('aPullRequestWithNoHumanResponseHasNoCompletionTime', async () => {
  const map = await mapOf([pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z')]);

  expect(map?.points[0]).toMatchObject({ waitingHours: 6, totalHours: 6 });
  expect(map?.points[0]?.completionHours).toBeUndefined();
});

test('aBotCommentIsNotAResponse', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T09:00:00Z', robot)),
  ]);

  expect(map?.points[0]?.completionHours).toBeUndefined();
});

test('theAuthorsOwnCommentIsNotAResponse', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T09:00:00Z', ann)),
  ]);

  expect(map?.points[0]?.completionHours).toBeUndefined();
});

test('theClockStartsWhenThePullRequestBecameReadyForReview', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T00:00:00Z', '2026-02-02T14:00:00Z', {
      ...reviewedBy('2026-02-02T10:00:00Z'),
      draftEvents: [{ kind: 'ready_for_review', at: '2026-02-02T08:00:00Z' }],
    }),
  ]);

  expect(map?.points[0]).toMatchObject({ waitingHours: 2, completionHours: 4 });
});

test('inWorkingTimeWaitingPlusCompletionIsTheTotalReviewTime', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const map = await mapOf(
    [pullRequest(1, '2026-02-06T15:00:00Z', '2026-02-09T11:00:00Z', reviewedBy('2026-02-09T10:00:00Z'))],
    { workSchedule },
  );

  expect(map?.points[0]).toMatchObject({ waitingHours: 3, completionHours: 1, totalHours: 4 });
});

test('thePointHasNoAuthorOrReviewerLogin', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T10:00:00Z')),
  ]);

  expect(JSON.stringify(map)).not.toMatch(/ann|bob/);
});

test('eachPointNamesItsRepositoryAndTheLinkToThePullRequest', async () => {
  const map = await mapOf([pullRequest(7, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z')]);

  expect(map?.points[0]).toMatchObject({
    repository: 'acme/app',
    number: 7,
    url: 'https://github.com/acme/app/pull/7',
  });
});

test('aPointCountsItsHumanComments', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', {
      comments: [
        { actor: bob, at: '2026-02-02T09:00:00Z' },
        { actor: robot, at: '2026-02-02T09:30:00Z' },
      ],
      reviewComments: [{ actor: ann, at: '2026-02-02T11:00:00Z' }],
    }),
  ]);

  expect(map?.points[0]?.comments).toBe(2);
});

test('theCommentOffsetsAreHoursFromReadyForReviewInTimeOrder', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', {
      comments: [{ actor: bob, at: '2026-02-02T12:00:00Z' }],
      reviewComments: [{ actor: ann, at: '2026-02-02T09:00:00Z' }],
      reviews: [
        { actor: robot, at: '2026-02-02T10:00:00Z', hasBody: true },
        { actor: bob, at: '2026-02-02T13:00:00Z', hasBody: false },
      ],
    }),
  ]);

  expect(map?.points[0]?.commentOffsets).toEqual([1, 4]);
});

test('aPointBelongsToThePeriodTheChartPutsItIn', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z'),
    pullRequest(2, '2026-03-02T08:00:00Z', '2026-03-02T12:00:00Z'),
  ]);

  expect(map?.points.map((point) => point.period)).toEqual(['2026-02', '2026-03']);
});

test('aMergeOnANonWorkingDayBelongsToThePeriodOfItsCalendarDay', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const map = await mapOf([pullRequest(1, '2026-02-06T15:00:00Z', '2026-02-07T10:00:00Z')], {
    workSchedule,
    period: 'daily',
    since: '2026-02-06',
    until: '2026-02-09',
  });

  expect(map?.points[0]?.period).toBe('2026-02-06');
});

test('theWholeRangeIsOnePeriodUnderTheOverallPeriod', async () => {
  const map = await mapOf([pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z')], { period: 'overall' });

  expect(map?.points[0]?.period).toBe('overall');
});

test('thePointsPoolEveryRepositoryAndLinkToTheirOwn', async () => {
  const map = await mapFor(
    new Map([
      [repository, [pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z')]],
      [otherRepository, [pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T12:00:00Z')]],
    ]),
  );

  expect(map?.points.map((point) => point.url).sort()).toEqual([
    'https://github.com/acme/api/pull/1',
    'https://github.com/acme/app/pull/1',
  ]);
});

test('theWaitingMedianIsTheReviewWaitingTimeOfTheSamePullRequests', async () => {
  const pullRequests = [
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T09:00:00Z')),
    pullRequest(2, '2026-02-03T08:00:00Z', '2026-02-03T14:00:00Z', reviewedBy('2026-02-03T12:00:00Z')),
    pullRequest(3, '2026-02-04T08:00:00Z', '2026-02-04T14:00:00Z'),
  ];

  const map = await mapOf(pullRequests, { period: 'overall' });

  expect(map?.median.waiting).toBe(4);
});

test('theCompletionMedianCountsOnlyPullRequestsWithAHumanResponse', async () => {
  const map = await mapOf(
    [
      pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T12:00:00Z')),
      pullRequest(2, '2026-02-03T08:00:00Z', '2026-02-03T14:00:00Z', reviewedBy('2026-02-03T10:00:00Z')),
      pullRequest(3, '2026-02-04T08:00:00Z', '2026-02-04T14:00:00Z'),
    ],
    { period: 'overall' },
  );

  expect(map?.median.completion).toBe(3);
});

test('thePeriodMediansFollowThePullRequestsOfThatPeriod', async () => {
  const map = await mapOf([
    pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z', reviewedBy('2026-02-02T09:00:00Z')),
    pullRequest(2, '2026-03-02T08:00:00Z', '2026-03-02T14:00:00Z', reviewedBy('2026-03-02T12:00:00Z')),
  ]);

  expect(map?.periodMedians).toEqual({
    '2026-02': { waiting: 1, completion: 5 },
    '2026-03': { waiting: 4, completion: 2 },
  });
});

test('aPeriodWithNoResponseAtAllHasNoCompletionMedian', async () => {
  const map = await mapOf([pullRequest(1, '2026-02-02T08:00:00Z', '2026-02-02T14:00:00Z')]);

  expect(map?.periodMedians['2026-02']).toEqual({ waiting: 6 });
});

test('aRangeWithNoMergedPullRequestsHasNoPointsAndNoMedians', async () => {
  const map = await mapOf([]);

  expect(map?.points).toEqual([]);
  expect(map?.median).toEqual({});
});
