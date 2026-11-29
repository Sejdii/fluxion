import { expect, test } from 'vitest';
import {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  parseWorkSchedule,
  queryDashboard,
  queryMetric,
  queryPullRequestCount,
  type Migration,
  type MetricPorts,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '../../src/index.js';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-06-20T10:00:00Z');
const everyDay = 'mon-sun';
const warsaw = parseWorkSchedule({ days: everyDay, timeZone: 'Europe/Warsaw' });
const newYork = parseWorkSchedule({ days: everyDay, timeZone: 'America/New_York' });

function mergedAt(timestamp: string, number: number): PullRequestActivity {
  return {
    number,
    author: { login: 'ann', isBot: false },
    createdAt: '2025-01-01T00:00:00Z',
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
  source.set(repository, timestamps.map((timestamp, index) => mergedAt(timestamp, index + 1)));
  return source;
}

function portsOf(source: InMemoryPullRequestSource, migrations: Migration[] = []): MetricPorts {
  return { pullRequests: source, repositories: new InMemoryRepositoryFinder(repository), migrations };
}

function request(overrides: Partial<MetricRequest>): MetricRequest {
  return { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'daily', workSchedule: warsaw, ...overrides };
}

async function countsOf(overrides: Partial<MetricRequest>, ...timestamps: string[]): Promise<[string, number][]> {
  const result = await queryMetric(portsOf(sourceWith(...timestamps)), request(overrides), now);
  return result.rows.map((row) => [row.period, row.n]);
}

test('aMergeJustAfterMidnightAheadOfUtcCountsOnTheNewDay', async () => {
  const counts = await countsOf({ since: '2026-05-31', until: '2026-06-01' }, '2026-05-31T21:59:59Z', '2026-05-31T22:30:00Z');

  expect(counts).toEqual([
    ['2026-05-31', 1],
    ['2026-06-01', 1],
  ]);
});

test('aFridayEveningMergeBehindUtcStaysOnFriday', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', timeZone: 'America/New_York' });

  const counts = await countsOf({ workSchedule, since: '2026-06-04', until: '2026-06-05' }, '2026-06-06T02:00:00Z');

  expect(counts).toEqual([
    ['2026-06-04', 0],
    ['2026-06-05', 1],
  ]);
});

test('aMondayMergeJustAfterLocalMidnightIsNotMovedToFriday', async () => {
  const workSchedule = parseWorkSchedule({ days: 'mon-fri', timeZone: 'Europe/Warsaw' });

  const counts = await countsOf({ workSchedule, since: '2026-06-05', until: '2026-06-08' }, '2026-06-07T22:30:00Z');

  expect(counts).toEqual([
    ['2026-06-05', 0],
    ['2026-06-08', 1],
  ]);
});

test('weeksFollowTheScheduleTimeZone', async () => {
  const counts = await countsOf({ period: 'weekly', since: '2026-06-01', until: '2026-06-14' }, '2026-06-07T22:30:00Z');

  expect(counts).toEqual([
    ['2026-06-01', 0],
    ['2026-06-08', 1],
  ]);
});

test('monthsFollowTheScheduleTimeZone', async () => {
  const counts = await countsOf({ workSchedule: newYork, period: 'monthly', since: '2026-05-01', until: '2026-06-20' }, '2026-06-01T03:00:00Z');

  expect(counts).toEqual([
    ['2026-05', 1],
    ['2026-06', 0],
  ]);
});

test('withoutAWorkScheduleDatesStayUtc', async () => {
  const counts = await countsOf({ workSchedule: undefined, since: '2026-05-31', until: '2026-06-01' }, '2026-05-31T22:30:00Z');

  expect(counts).toEqual([
    ['2026-05-31', 1],
    ['2026-06-01', 0],
  ]);
});

test('theRangeHoldsTheMergesOfItsCalendarDates', async () => {
  const merges = ['2026-05-31T21:59:59Z', '2026-05-31T22:00:00Z', '2026-06-01T21:59:59Z', '2026-06-01T22:00:00Z'];

  const counts = await countsOf({ period: 'overall', since: '2026-06-01', until: '2026-06-01' }, ...merges);

  expect(counts).toEqual([['overall', 2]]);
});

test('theCountHoldsExactlyTheMergesOfTheZonedRange', async () => {
  const source = sourceWith('2026-05-31T21:59:59Z', '2026-05-31T22:00:00Z', '2026-06-01T21:59:59Z', '2026-06-01T22:00:00Z');

  const result = await queryPullRequestCount(portsOf(source), { since: '2026-06-01', until: '2026-06-01', workSchedule: warsaw }, now);

  expect(result.count).toBe(2);
});

test('theCountWithoutAScheduleCoversUtcDates', async () => {
  const source = sourceWith('2026-05-31T22:00:00Z', '2026-06-01T23:59:59Z');

  const result = await queryPullRequestCount(portsOf(source), { since: '2026-06-01', until: '2026-06-01' }, now);

  expect(result.count).toBe(1);
});

test('theDefaultRangeEndsOnTodayInTheScheduleTimeZone', async () => {
  const lateEvening = new Date('2026-06-20T22:30:00Z');

  const result = await queryMetric(portsOf(sourceWith()), request({}), lateEvening);

  expect(result.range.until).toBe('2026-06-21');
});

test('theCountRangeEndsOnTodayInTheScheduleTimeZone', async () => {
  const lateEvening = new Date('2026-06-20T22:30:00Z');

  const result = await queryPullRequestCount(portsOf(sourceWith()), { workSchedule: warsaw }, lateEvening);

  expect(result.range.until).toBe('2026-06-21');
});

test('aPeriodFinishedInTheScheduleTimeZoneIsNotInProgress', async () => {
  const justAfterMidnight = new Date('2026-06-30T22:30:00Z');

  const result = await queryMetric(portsOf(sourceWith()), request({ period: 'monthly', since: '2026-06-01', until: '2026-06-30' }), justAfterMidnight);

  expect(result.rows).toEqual([{ period: '2026-06', n: 0, value: 0 }]);
});

test('aPeriodUnfinishedInTheScheduleTimeZoneIsInProgress', async () => {
  const stillJune = new Date('2026-07-01T02:00:00Z');

  const result = await queryMetric(portsOf(sourceWith()), request({ workSchedule: newYork, period: 'monthly', since: '2026-06-01', until: '2026-06-30' }), stillJune);

  expect(result.rows[0]?.inProgress).toBe(true);
});

test('thePreviousRangeIsMadeOfTheSameZonedDates', async () => {
  const source = sourceWith('2026-05-30T21:59:59Z', '2026-05-30T22:00:00Z', '2026-05-31T22:00:00Z');

  const dashboard = await queryDashboard(portsOf(source), request({ since: '2026-06-01', until: '2026-06-01' }), now);

  expect(dashboard.previousRange).toEqual({ since: '2026-05-31', until: '2026-05-31' });
  expect(dashboard.metrics.find((metric) => metric.id === 'prsMerged')?.tiles.previous).toMatchObject({ n: 1 });
});

test('theLargeLoadCountFollowsTheZonedRange', async () => {
  const source = sourceWith('2026-05-31T22:00:00Z', '2026-05-31T22:30:00Z');

  const dashboard = await queryDashboard(portsOf(source), { ...request({ since: '2026-06-01', until: '2026-06-01' }), largeLoadThreshold: 1 }, now);

  expect(dashboard.metrics[0]?.tiles.previous).toEqual({ skipped: 'largeLoad', threshold: 1 });
});

test('aDaylightSavingDayStartsAndEndsAtLocalMidnight', async () => {
  const counts = await countsOf({ since: '2026-03-29', until: '2026-03-29' }, '2026-03-28T22:59:59Z', '2026-03-28T23:00:00Z', '2026-03-29T21:59:59Z', '2026-03-29T22:00:00Z');

  expect(counts).toEqual([['2026-03-29', 2]]);
});

test('theCountOfADaylightSavingDayUsesLocalMidnights', async () => {
  const source = sourceWith('2026-10-24T21:59:59Z', '2026-10-24T22:00:00Z', '2026-10-25T22:59:59Z', '2026-10-25T23:00:00Z');

  const result = await queryPullRequestCount(portsOf(source), { since: '2026-10-25', until: '2026-10-25', workSchedule: warsaw }, now);

  expect(result.count).toBe(2);
});

const moved: Migration[] = [{ repository, from: '2026-06-01', former: [{ repository: { ...repository, name: 'old-app' }, until: '2026-05-30' }] }];

function migratedSource(): InMemoryPullRequestSource {
  const source = sourceWith('2026-05-31T22:30:00Z', '2026-06-01T10:00:00Z');
  source.set({ ...repository, name: 'old-app' }, [mergedAt('2026-05-30T22:30:00Z', 3)]);
  return source;
}

test('migrationDatesStayUtcWhateverTheScheduleSays', async () => {
  const result = await queryMetric(portsOf(migratedSource(), moved), request({ since: '2026-05-31', until: '2026-06-01' }), now);

  expect(result.rows.map((row) => [row.period, row.n])).toEqual([
    ['2026-05-31', 1],
    ['2026-06-01', 1],
  ]);
});

test('aPeriodMadeOfAGapDateIsPartialWithNoCountedDays', async () => {
  const result = await queryMetric(portsOf(migratedSource(), moved), request({ since: '2026-05-31', until: '2026-06-01' }), now);

  expect(result.rows.map((row) => [row.partial, row.noCountedDays])).toEqual([
    [true, true],
    [undefined, undefined],
  ]);
});

test('theCountAppliesMigrationDatesToUtcInstants', async () => {
  const result = await queryPullRequestCount(portsOf(migratedSource(), moved), { since: '2026-05-31', until: '2026-06-01', workSchedule: warsaw }, now);

  expect(result.count).toBe(2);
});
