import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { Account, type PullRequestActivity, type RepositoryRef } from '#src/domain/index.ts';
import { parseWorkSchedule } from '@fluxion/insight';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { finding, portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const otherRepository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const now = new Date('2026-03-20T10:00:00Z');

function pullRequest(number: number, createdAt: string, mergedAt: string): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt,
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

function mergedAt(number: number, timestamp: string): PullRequestActivity {
  return pullRequest(number, '2026-02-01T00:00:00Z', timestamp);
}

async function pooledHeatmapFor(
  pullRequests: Map<RepositoryRef, PullRequestActivity[]>,
  overrides: Partial<DashboardRequest> = {},
) {
  const source = sourceOf();
  pullRequests.forEach((activity, ref) => source.set(ref, activity));
  const ports = portsOver({ pullRequests: source, repositories: finding(...pullRequests.keys()) });
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
  const { metrics } = await readPullRequests(ports, request, now);
  return panelOf(
    metrics.find((metric) => metric.id === 'prsMerged'),
    'weekly-heatmap',
  )?.heatmap;
}

function heatmapFor(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  return pooledHeatmapFor(new Map([[repository, pullRequests]]), overrides);
}

function cellsWithCounts(view: { weekdays: string[]; hours: number[]; counts: number[][] } | undefined) {
  return (view?.weekdays ?? []).flatMap((weekday, row) =>
    (view?.hours ?? []).flatMap((hour, column) => {
      const count = view?.counts[row]?.[column] ?? 0;
      return count > 0 ? [`${weekday} ${hour}: ${count}`] : [];
    }),
  );
}

test('onlyPrsMergedCarriesAWeeklyHeatmap', async () => {
  const source = sourceOf([repository, [mergedAt(1, '2026-02-02T10:00:00Z')]]);
  const ports = portsOver({ pullRequests: source, repositories: finding(repository) });

  const { metrics } = await readPullRequests(ports, { family: 'pr', period: 'monthly' }, now);

  expect(metrics.filter((metric) => panelOf(metric, 'weekly-heatmap')).map((metric) => metric.id)).toEqual([
    'prsMerged',
  ]);
});

test('withoutAWorkScheduleTheMergedViewCountsEveryMergeOnAllSevenDaysAndHoursInUtc', async () => {
  const heatmap = await heatmapFor([
    mergedAt(1, '2026-02-02T10:15:00Z'),
    mergedAt(2, '2026-02-09T10:59:00Z'),
    mergedAt(3, '2026-02-08T23:30:00Z'),
  ]);

  expect(heatmap?.merged).toMatchObject({
    weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    hours: Array.from({ length: 24 }, (_, hour) => hour),
    partialHours: [],
    outside: 0,
    total: 3,
    timeZone: 'UTC',
  });
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 10: 2', 'sun 23: 1']);
});

test('theReadyForReviewViewPlacesEachMergedPullRequestByWhenItWasOpenedToReview', async () => {
  const heatmap = await heatmapFor([
    pullRequest(1, '2026-02-03T08:20:00Z', '2026-02-05T16:00:00Z'),
    {
      ...pullRequest(2, '2026-02-03T08:40:00Z', '2026-02-05T16:00:00Z'),
      draftEvents: [{ kind: 'ready_for_review', at: '2026-02-04T14:05:00Z' }],
    },
  ]);

  expect(cellsWithCounts(heatmap?.readyForReview)).toEqual(['tue 8: 1', 'wed 14: 1']);
});

test('theMergedViewPlacesEachMergedPullRequestByItsMerge', async () => {
  const heatmap = await heatmapFor([pullRequest(1, '2026-02-03T08:20:00Z', '2026-02-05T16:00:00Z')]);

  expect(cellsWithCounts(heatmap?.merged)).toEqual(['thu 16: 1']);
});

test('aWholeHourScheduleShowsItsWorkingDaysAndHoursWithNoPartialHour', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-02T09:00:00Z')], { workSchedule });

  expect(heatmap?.merged).toMatchObject({
    weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    hours: [9, 10, 11, 12, 13, 14, 15, 16],
    partialHours: [],
    timeZone: 'UTC',
  });
});

test('aMergeAtTheEndOfTheWorkingHoursIsOutside', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:00-17:00', timeZone: 'UTC' });

  const heatmap = await heatmapFor(
    [mergedAt(1, '2026-02-02T16:59:00Z'), mergedAt(2, '2026-02-02T17:00:00Z'), mergedAt(3, '2026-02-02T08:59:00Z')],
    { workSchedule },
  );

  expect(heatmap?.merged).toMatchObject({ outside: 2, total: 3 });
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 16: 1']);
});

test('aHalfHourScheduleShowsItsEdgeHoursAsPartial', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:30-17:30', timeZone: 'UTC' });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-02T12:00:00Z')], { workSchedule });

  expect(heatmap?.merged).toMatchObject({
    hours: [9, 10, 11, 12, 13, 14, 15, 16, 17],
    partialHours: [9, 17],
  });
});

test('underAHalfHourStartAMergeBeforeTheStartIsOutsideAndNotMovedToTheFirstHour', async () => {
  const workSchedule = parseWorkSchedule({ hours: '09:30-17:30', timeZone: 'UTC' });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-02T09:10:00Z'), mergedAt(2, '2026-02-02T09:40:00Z')], {
    workSchedule,
  });

  expect(heatmap?.merged.outside).toBe(1);
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 9: 1']);
});

test('nonWorkingDaysAreLeftOutAndTheirMergesCountedAsOutside', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-thu', hours: '09:00-17:00', timeZone: 'UTC' });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-06T10:00:00Z'), mergedAt(2, '2026-02-07T10:00:00Z')], {
    workSchedule,
  });

  expect(heatmap?.merged).toMatchObject({ weekdays: ['mon', 'tue', 'wed', 'thu'], outside: 2, total: 2 });
});

test('theScheduleTimeZoneMovesAMomentToItsLocalWeekdayAndHour', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-sun', hours: '00:00-23:59', timeZone: 'Asia/Tokyo' });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-01T23:30:00Z')], { workSchedule });

  expect(heatmap?.merged.timeZone).toBe('Asia/Tokyo');
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 8: 1']);
});

test('theHeatmapPoolsTheMergedPullRequestsOfEverySelectedRepository', async () => {
  const heatmap = await pooledHeatmapFor(
    new Map([
      [repository, [mergedAt(1, '2026-02-02T10:00:00Z')]],
      [otherRepository, [mergedAt(1, '2026-02-02T10:30:00Z')]],
    ]),
  );

  expect(heatmap?.merged.total).toBe(2);
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 10: 2']);
});

test('onlyMergedPullRequestsOfTheRangeAreCounted', async () => {
  const heatmap = await heatmapFor([mergedAt(1, '2026-01-20T10:00:00Z'), mergedAt(2, '2026-02-02T10:00:00Z')]);

  expect(heatmap?.merged.total).toBe(1);
});

test('aRangeWithNoMergedPullRequestsHasEmptyViews', async () => {
  const heatmap = await heatmapFor([]);

  expect(heatmap?.readyForReview).toMatchObject({ total: 0, outside: 0 });
  expect(cellsWithCounts(heatmap?.readyForReview)).toEqual([]);
});

test('withOutsideHoursAHalfHourStartShowsTheHourItCutsAsPartial', async () => {
  const workSchedule = parseWorkSchedule({ hours: '08:30-16:00', timeZone: 'UTC', outsideHours: true });

  const heatmap = await heatmapFor([mergedAt(1, '2026-02-02T08:10:00Z'), mergedAt(2, '2026-02-02T08:40:00Z')], {
    workSchedule,
  });

  expect(heatmap?.merged).toMatchObject({ partialHours: [8], outside: 1, outsideHours: true });
  expect(cellsWithCounts(heatmap?.merged)).toEqual(['mon 8: 1']);
});
