import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { InMemoryPublicHolidays, parseWorkSchedule, UsageError } from '@fluxion/insight';
import { explainPullRequest } from '#src/domain/features/explain/explain-pull-request.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const MONDAY_HOLIDAY = '2026-03-09';
const withHoliday = parseWorkSchedule({ holidays: MONDAY_HOLIDAY, timeZone: 'UTC' });
const inPoland = parseWorkSchedule({ holidayCountry: 'PL', timeZone: 'UTC' });

function pullRequest(readyAt: string, mergedAt: string, commentedAt?: string): PullRequestActivity {
  return {
    number: 1,
    author: new Account('ann', false),
    createdAt: readyAt,
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: commentedAt ? [{ actor: new Account('bob', false), at: commentedAt }] : [],
    reviewComments: [],
    reviews: [],
  };
}

async function valueOf(metric: string, pr: PullRequestActivity, overrides: Partial<MetricRequest> = {}) {
  const ports = portsWith(pr);
  const request = {
    family: 'pr',
    metric,
    statistic: 'median',
    period: 'overall',
    since: '2026-03-01',
    until: '2026-03-20',
    workSchedule: withHoliday,
    ...overrides,
  };
  return (await queryMetric(ports, request, now)).rows[0]?.value;
}

function portsWith(...pullRequests: PullRequestActivity[]) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const publicHolidays = new InMemoryPublicHolidays({ PL: [MONDAY_HOLIDAY] });
  return { pullRequests: source, repositories: new InMemoryRepositoryFinder(repository), publicHolidays };
}

const fridayToTuesday = pullRequest('2026-03-06T16:00:00Z', '2026-03-10T10:00:00Z');

test('aWaitSpanningAHolidaySkipsIt', async () => {
  expect(await valueOf('totalReviewTime', fridayToTuesday)).toBe(2);
});

test('aCommentOnAHolidayCountsAsTheEndOfTheLastWorkingHoursBefore', async () => {
  const pr = pullRequest('2026-03-06T16:00:00Z', '2026-03-10T10:00:00Z', '2026-03-09T12:00:00Z');

  expect(await valueOf('reviewWaitingTime', pr)).toBe(1);
});

test('aPullRequestReadyOnAHolidayStartsAtTheNextStartOfWorkingHours', async () => {
  const pr = pullRequest('2026-03-09T11:00:00Z', '2026-03-10T11:00:00Z');

  expect(await valueOf('totalReviewTime', pr)).toBe(2);
});

test('mergedWithinADaySkipsHolidays', async () => {
  expect(await valueOf('mergedWithinDay', fridayToTuesday, { statistic: 'share' })).toBe(100);
});

async function rowsOf(overrides: Partial<MetricRequest>, ...mergedAts: string[]) {
  const merged = mergedAts.map((mergedAt, index) => ({
    ...pullRequest('2026-03-01T00:00:00Z', mergedAt),
    number: index + 1,
  }));
  const ports = portsWith(...merged);
  const request = {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'daily',
    since: '2026-03-06',
    until: '2026-03-10',
    workSchedule: withHoliday,
    ...overrides,
  };
  return (await queryMetric(ports, request, now)).rows.map((row) => [row.period, row.n]);
}

test('aHolidayHasNoDayPeriodAndItsMergesBelongToTheWorkingDayBefore', async () => {
  expect(await rowsOf({}, '2026-03-09T10:00:00Z')).toEqual([
    ['2026-03-06', 1],
    ['2026-03-10', 0],
  ]);
});

async function panelsOfMerge(timestamp: string, holidays = MONDAY_HOLIDAY) {
  const ports = portsWith(pullRequest(timestamp, timestamp));
  const request = {
    family: 'pr',
    period: 'monthly',
    since: '2026-03-01',
    until: '2026-03-20',
    workSchedule: parseWorkSchedule({ holidays, timeZone: 'UTC' }),
  };
  const prsMerged = (await readPullRequests(ports, request, now)).metrics.find((metric) => metric.id === 'prsMerged');
  return {
    calendar: panelOf(prsMerged, 'calendar-heatmap')?.heatmap,
    weekly: panelOf(prsMerged, 'weekly-heatmap')?.heatmap,
  };
}

test('theCalendarHeatmapCountsAMergeOnAHolidayAsOutside', async () => {
  const { calendar } = await panelsOfMerge('2026-03-09T10:00:00Z');

  expect(calendar).toMatchObject({ outside: 1, total: 1 });
  expect(calendar?.cells.map((cell) => cell.date)).not.toContain('2026-03-09');
});

test('theCalendarHeatmapNamesTheHolidaysThatFallOnAWorkingWeekday', async () => {
  const { calendar } = await panelsOfMerge('2026-03-10T10:00:00Z', '2026-03-08,2026-03-09,2026-04-06');

  expect(calendar?.holidays).toEqual(['2026-03-09']);
});

test('theWeeklyHeatmapCountsAMergeAndReadyForReviewOnAHolidayAsOutside', async () => {
  const { weekly } = await panelsOfMerge('2026-03-09T10:00:00Z');

  expect(weekly).toMatchObject({ merged: { outside: 1 }, readyForReview: { outside: 1 } });
});

test('explainSkipsHolidays', async () => {
  const explanation = await explainPullRequest(portsWith(fridayToTuesday), {
    number: 1,
    workSchedule: withHoliday,
  });

  expect(explanation.values).toContainEqual({ metric: 'totalReviewTime', unit: 'hours', value: 2 });
});

test('aWaitSpanningAPublicHolidaySkipsIt', async () => {
  expect(await valueOf('totalReviewTime', fridayToTuesday, { workSchedule: inPoland })).toBe(2);
});

test('publicHolidaysAndOwnDatesAreBothSkipped', async () => {
  const workSchedule = parseWorkSchedule({ holidayCountry: 'PL', holidays: '2026-03-06', timeZone: 'UTC' });

  expect(await valueOf('totalReviewTime', fridayToTuesday, { workSchedule })).toBe(1);
});

test('aPublicHolidayHasNoDayPeriod', async () => {
  expect(await rowsOf({ workSchedule: inPoland }, '2026-03-09T10:00:00Z')).toEqual([
    ['2026-03-06', 1],
    ['2026-03-10', 0],
  ]);
});

test('anUnknownHolidayCountryIsAUsageError', async () => {
  const workSchedule = parseWorkSchedule({ holidayCountry: 'XX', timeZone: 'UTC' });

  await expect(valueOf('totalReviewTime', fridayToTuesday, { workSchedule })).rejects.toThrow(
    new UsageError('Unknown holiday country or region "XX". Use a code such as PL or DE-BY'),
  );
});
