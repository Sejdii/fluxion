import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import {
  deletedAccount,
  InMemoryExportStore,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type Migration,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { parseWorkSchedule, type DashboardProgress } from '@fluxion/insight';
import { queryPullRequestCount } from '#src/domain/features/count/count-query.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const former: RepositoryRef = { ...repository, name: 'old-app' };
const now = new Date('2026-11-20T10:00:00Z');

function scheduleIn(timeZone: string) {
  return parseWorkSchedule({ days: 'mon-sun', timeZone });
}

function mergedAt(timestamp: string, number: number): PullRequestActivity {
  return {
    number,
    author: deletedAccount,
    createdAt: timestamp,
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

function sourceWith(...timestamps: string[]): InMemoryPullRequestSource {
  const source = new InMemoryPullRequestSource();
  source.set(
    repository,
    timestamps.map((timestamp, index) => mergedAt(timestamp, index + 1)),
  );
  return source;
}

function portsOf(source: InMemoryPullRequestSource): MetricPorts {
  return {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
}

async function countedSpanOf(date: string, timeZone: string) {
  const source = sourceWith();
  await queryPullRequestCount(portsOf(source), { since: date, until: date, workSchedule: scheduleIn(timeZone) }, now);
  return source.counted[0];
}

test.each([
  {
    day: 'theDayDaylightSavingStartsAfterMidnight',
    timeZone: 'Australia/Sydney',
    date: '2026-10-04',
    first: '2026-10-03T14:00:00Z',
    last: '2026-10-04T12:59:59Z',
  },
  {
    day: 'aDayWhoseMidnightIsSkipped',
    timeZone: 'America/Santiago',
    date: '2026-09-06',
    first: '2026-09-06T04:00:00Z',
    last: '2026-09-07T02:59:59Z',
  },
  {
    day: 'theDayAfterARepeatedHourBeforeMidnight',
    timeZone: 'America/Santiago',
    date: '2026-04-05',
    first: '2026-04-05T04:00:00Z',
    last: '2026-04-06T03:59:59Z',
  },
  {
    day: 'aDayWhoseMidnightIsRepeated',
    timeZone: 'Asia/Amman',
    date: '2021-10-29',
    first: '2021-10-28T21:00:00Z',
    last: '2021-10-29T21:59:59Z',
  },
])('theCountSearchesFromMidnightToMidnightOn $day', async ({ timeZone, date, first, last }) => {
  expect(await countedSpanOf(date, timeZone)).toEqual({ first, last });
});

const newYork = scheduleIn('America/New_York');
const juneFirstInNewYork = { since: '2026-06-01', until: '2026-06-01', workSchedule: newYork };
const aroundJuneFirstInNewYork = [
  '2026-06-01T03:59:59Z',
  '2026-06-01T04:00:00Z',
  '2026-06-02T03:59:59Z',
  '2026-06-02T04:00:00Z',
];

test('aZoneBehindUtcCountsTheMergesOfItsCalendarDates', async () => {
  const result = await queryPullRequestCount(portsOf(sourceWith(...aroundJuneFirstInNewYork)), juneFirstInNewYork, now);

  expect(result.count).toBe(2);
});

test('theDashboardOfAZoneBehindUtcLoadsTheMergesOfItsCalendarDates', async () => {
  const request = { family: 'pr', period: 'daily', ...juneFirstInNewYork };

  const dashboard = await readPullRequests(portsOf(sourceWith(...aroundJuneFirstInNewYork)), request, now);

  expect(dashboard.n).toBe(2);
});

test('exportedHistoryFollowsTheZonedBoundaries', async () => {
  const exports = new InMemoryExportStore();
  exports.put('old.json', {
    repository: former,
    until: '2026-06-30',
    pullRequests: aroundJuneFirstInNewYork.map(mergedAt),
  });
  const migrations: Migration[] = [
    { repository, from: '2026-07-01', former: [{ repository: former, until: '2026-06-30', file: 'old.json' }] },
  ];

  const result = await queryPullRequestCount(
    { ...portsOf(sourceWith()), migrations, exports },
    juneFirstInNewYork,
    now,
  );

  expect(result.count).toBe(2);
});

test('progressCountsTheUtcMonthsActuallyRead', async () => {
  const reported: DashboardProgress[] = [];
  const request = {
    family: 'pr',
    period: 'monthly',
    since: '2026-06-01',
    until: '2026-06-30',
    workSchedule: scheduleIn('Europe/Warsaw'),
  };

  await readPullRequests(portsOf(sourceWith()), request, now, (progress) => reported.push(progress));

  expect(reported[0]?.totalMonths).toBe(2);
});
