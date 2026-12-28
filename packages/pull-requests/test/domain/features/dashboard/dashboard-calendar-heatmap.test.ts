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

function mergedAt(number: number, timestamp: string): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2026-02-01T00:00:00Z',
    state: 'merged',
    mergedAt: timestamp,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

async function metricsFor(
  pullRequests: Map<RepositoryRef, PullRequestActivity[]>,
  overrides: Partial<DashboardRequest>,
) {
  const source = new InMemoryPullRequestSource();
  pullRequests.forEach((activity, ref) => source.set(ref, activity));
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(...pullRequests.keys()),
  };
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
  return (await readPullRequests(ports, request, now)).metrics;
}

async function calendarFor(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const metrics = await metricsFor(new Map([[repository, pullRequests]]), overrides);
  return panelOf(
    metrics.find((metric) => metric.id === 'prsMerged'),
    'calendar-heatmap',
  )?.heatmap;
}

function counted(calendar: { cells: { date: string; count: number }[] } | undefined) {
  return (calendar?.cells ?? []).filter((cell) => cell.count > 0).map((cell) => `${cell.date}: ${cell.count}`);
}

function onDays(counts: number[]): PullRequestActivity[] {
  return counts.flatMap((count, day) =>
    Array.from({ length: count }, (_, index) =>
      mergedAt(day * 100 + index, `2026-02-${String(day + 1).padStart(2, '0')}T10:00:00Z`),
    ),
  );
}

test('onlyPrsMergedCarriesACalendarHeatmap', async () => {
  const metrics = await metricsFor(new Map([[repository, [mergedAt(1, '2026-02-02T10:00:00Z')]]]), {});

  expect(metrics.filter((metric) => panelOf(metric, 'calendar-heatmap')).map((metric) => metric.id)).toEqual([
    'prsMerged',
  ]);
});

test('eachDateOfTheRangeIsACellCountedByItsMergeDateInUtcWithoutASchedule', async () => {
  const calendar = await calendarFor(
    [mergedAt(1, '2026-02-02T10:00:00Z'), mergedAt(2, '2026-02-02T23:59:00Z'), mergedAt(3, '2026-02-08T23:30:00Z')],
    { since: '2026-02-01', until: '2026-02-10' },
  );

  expect(calendar).toMatchObject({
    weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    first: '2026-02-01',
    last: '2026-02-10',
    outside: 0,
    total: 3,
    timeZone: 'UTC',
  });
  expect(calendar?.cells).toHaveLength(10);
  expect(counted(calendar)).toEqual(['2026-02-02: 2', '2026-02-08: 1']);
});

test('theGridEndsToday', async () => {
  const calendar = await calendarFor([mergedAt(1, '2026-03-19T10:00:00Z')], {
    since: '2026-03-15',
    until: '2026-03-31',
  });

  expect(calendar).toMatchObject({ first: '2026-03-15', last: '2026-03-20' });
  expect(calendar?.cells.at(-1)?.date).toBe('2026-03-20');
});

test('mergesAreCountedOnceAndPooledOverEverySelectedRepository', async () => {
  const metrics = await metricsFor(
    new Map([
      [repository, [mergedAt(1, '2026-02-02T10:00:00Z')]],
      [otherRepository, [mergedAt(2, '2026-02-02T12:00:00Z')]],
    ]),
    { since: '2026-02-01', until: '2026-02-10' },
  );

  const calendar = panelOf(
    metrics.find((metric) => metric.id === 'prsMerged'),
    'calendar-heatmap',
  )?.heatmap;

  expect(counted(calendar)).toEqual(['2026-02-02: 2']);
});

test('theSchedulesTimeZoneDecidesTheDateOfAMerge', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-sun', hours: '09:00-17:00', timeZone: 'America/New_York' });

  const calendar = await calendarFor([mergedAt(1, '2026-02-03T02:30:00Z')], {
    since: '2026-02-01',
    until: '2026-02-10',
    workSchedule,
  });

  expect(calendar?.timeZone).toBe('America/New_York');
  expect(counted(calendar)).toEqual(['2026-02-02: 1']);
});

test('aScheduleHidesItsNonWorkingWeekdaysAndCountsTheirMergesAsOutsideWithoutMovingThem', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'UTC' });

  const calendar = await calendarFor(
    [mergedAt(1, '2026-02-06T10:00:00Z'), mergedAt(2, '2026-02-07T10:00:00Z'), mergedAt(3, '2026-02-08T10:00:00Z')],
    { since: '2026-02-02', until: '2026-02-15', workSchedule },
  );

  expect(calendar).toMatchObject({ weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'], outside: 2, total: 3 });
  expect(calendar?.cells).toHaveLength(10);
  expect(counted(calendar)).toEqual(['2026-02-06: 1']);
});

test('thresholdsAreTheQuartilesOfTheDatesWithMerges', async () => {
  const calendar = await calendarFor(onDays([1, 2, 3, 4, 5, 6, 7, 8]), { since: '2026-02-01', until: '2026-02-10' });

  expect(calendar?.thresholds).toEqual([2, 4, 6, 8]);
});

test('fewerThanFourDistinctCountsGiveFewerThresholds', async () => {
  const calendar = await calendarFor(onDays([1, 1, 1, 5]), { since: '2026-02-01', until: '2026-02-10' });

  expect(calendar?.thresholds).toEqual([1, 5]);
});

test('aSingleCountGivesOneThreshold', async () => {
  const calendar = await calendarFor(onDays([3, 3]), { since: '2026-02-01', until: '2026-02-10' });

  expect(calendar?.thresholds).toEqual([3]);
});

test('withoutMergesThereAreNoThresholds', async () => {
  const calendar = await calendarFor([], { since: '2026-02-01', until: '2026-02-10' });

  expect(calendar).toMatchObject({ thresholds: [], total: 0, outside: 0 });
});
