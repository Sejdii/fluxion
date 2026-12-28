import { expect, test } from 'vitest';
import type { CommitActivity } from '#src/domain/index.ts';
import {
  commit,
  EARLIER,
  metricById,
  metricOf,
  NOW,
  ports,
  queryGitDashboard,
  repository,
  WEEKDAYS,
  other,
  type Part,
  historyOf,
  finding,
} from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };
const TWO_MONTHS = [commit('2026-01-10T10:00:00Z', 5, 2), commit('2026-02-10T10:00:00Z', 1, 4)];

test('everyPartCarriesTheTotalsOfEveryPeriod', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: TWO_MONTHS }) }),
    request,
    NOW,
  );

  const totals = (part: Part) => metricOf(dashboard, part).rows.map((row) => [row.period, row.values['total']]);
  expect(totals('changed')).toEqual([
    ['2026-01', 7],
    ['2026-02', 5],
    ['2026-03', 0],
    ['2026-04', 0],
  ]);
  expect(totals('added')).toEqual([
    ['2026-01', 5],
    ['2026-02', 1],
    ['2026-03', 0],
    ['2026-04', 0],
  ]);
  expect(totals('deleted')).toEqual([
    ['2026-01', 2],
    ['2026-02', 4],
    ['2026-03', 0],
    ['2026-04', 0],
  ]);
});

test('theSingleValueOfEachPartIsItsTotalOverTheRange', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: TWO_MONTHS }) }),
    request,
    NOW,
  );

  expect(metricOf(dashboard, 'changed').singleValue).toMatchObject({ n: 2, values: { total: 12 } });
  expect(metricOf(dashboard, 'added').singleValue.values['total']).toBe(6);
  expect(metricOf(dashboard, 'deleted').singleValue.values['total']).toBe(6);
  expect(dashboard.n).toBe(2);
});

test('repositoriesArePooled', async () => {
  const dashboard = await queryGitDashboard(
    ports({
      history: historyOf({
        [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 0)],
        [other.path]: [commit('2026-01-11T10:00:00Z', 2, 0)],
      }),
      repositories: finding(repository, other),
    }),
    request,
    NOW,
  );

  expect(metricOf(dashboard, 'added').rows[0]?.values['total']).toBe(3);
  expect(dashboard.repositories).toEqual(['acme/app', 'acme/lib']);
});

test('theTrendOfEachPartFollowsTheTotalRulesOfPullRequestsMerged', async () => {
  const growing = [1, 2, 3, 4, 5, 6].map((lines, index) =>
    commit(`2025-${String(index + 1).padStart(2, '0')}-10T10:00:00Z`, lines * 10, 0),
  );
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: growing }) }),
    { period: 'monthly', since: '2025-01-01', until: '2025-06-30' },
    NOW,
  );

  expect(metricOf(dashboard, 'added').trend).toMatchObject({ verdict: 'rising' });
  expect(metricOf(dashboard, 'deleted').trend).toMatchObject({ verdict: 'steady' });
});

function monthly(months: number[]): CommitActivity[] {
  return months.map((month, index) => commit(`2025-${String(index + 1).padStart(2, '0')}-10T10:00:00Z`, month, 0));
}

function endsOf(dashboard: Awaited<ReturnType<typeof queryGitDashboard>>): string[] {
  const { trend } = metricOf(dashboard, 'added');
  return trend.verdict === 'notEnoughPeriods' ? [] : [...trend.first.periods, ...trend.last.periods];
}

test('aPeriodInProgressIsMarkedAndLeftOutOfTheTrend', async () => {
  const commits = [...monthly([10, 10, 10, 10, 10, 10, 10, 10, 10, 10]), commit('2026-01-10T10:00:00Z', 999, 0)];
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: commits }) }),
    { period: 'monthly', since: '2025-01-01', until: '2026-05-20' },
    NOW,
  );

  const rows = metricOf(dashboard, 'added').rows;
  expect(rows[rows.length - 1]).toMatchObject({ period: '2026-05', inProgress: true });
  expect(endsOf(dashboard)).not.toContain('2026-05');
});

test('aPeriodOnlyPartlyInsideTheRangeIsMarkedPartialAndLeftOutOfTheTrend', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: monthly([900, 10, 10, 10, 10, 10, 10, 10, 10, 10]) }) }),
    { period: 'monthly', since: '2025-01-15', until: '2025-12-31' },
    NOW,
  );

  const rows = metricOf(dashboard, 'added').rows;
  expect(rows[0]).toMatchObject({ period: '2025-01', partial: true });
  expect(rows[1]?.partial).toBeUndefined();
  expect(endsOf(dashboard)).not.toContain('2025-01');
});

test('aUnavailableRepositoryFailsTheQueryWithItsReason', async () => {
  const unavailable = ports({ history: historyOf({ [repository.path]: [EARLIER] }) });
  unavailable.history.failWith(repository.path, 'noGit');

  await expect(queryGitDashboard(unavailable, request, NOW)).rejects.toThrow('acme/app needs git');
});

test('theDayPeriodNeedsARangeOfAtMostTheDayPeriodLimit', async () => {
  const history = ports({ history: historyOf({ [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 1)] }) });

  await expect(
    queryGitDashboard(history, { period: 'daily', since: '2025-01-01', until: '2026-01-01' }, NOW),
  ).rejects.toThrow('The day period needs a range of at most 12 months');
});

test('everyPartCarriesTheDailyRateOfEveryPeriodBesideTheTotal', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-02-10T10:00:00Z', 20, 8)] }) }),
    request,
    NOW,
  );

  const rates = (part: Part) => metricOf(dashboard, part, true).rows.map((row) => [row.period, row.values['total']]);
  expect(rates('changed')).toEqual([
    ['2026-01', 0],
    ['2026-02', 1],
    ['2026-03', 0],
    ['2026-04', 0],
  ]);
  expect(rates('added')[1]).toEqual(['2026-02', 20 / 28]);
  expect(rates('deleted')[1]).toEqual(['2026-02', 8 / 28]);
  expect(metricOf(dashboard, 'changed').rows[1]?.values['total']).toBe(28);
  expect(metricOf(dashboard, 'changed', true).unit).toBe('lines/day');
});

test('theDailyRateOfTheRangeIsItsTotalOverAllItsDaysNotAnAverageOfRates', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-02-10T10:00:00Z', 120, 0)] }) }),
    request,
    NOW,
  );

  expect(metricOf(dashboard, 'changed', true).singleValue).toMatchObject({ n: 1, values: { total: 1 } });
  const rates = metricOf(dashboard, 'changed', true).rows.map((row) => row.values['total'] as number);
  expect(rates.reduce((sum, rate) => sum + rate, 0) / rates.length).not.toBe(1);
});

test('aPartialPeriodTakesPartInTheDailyRateTrendButNotInTheTotalTrend', async () => {
  const weeks = { period: 'weekly', since: '2026-01-07', until: '2026-02-28' };
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    weeks,
    NOW,
  );

  const changed = metricOf(dashboard, 'changed');
  const changedPerDay = metricOf(dashboard, 'changed', true);
  expect(changedPerDay.trend).toMatchObject({ first: { periods: ['2026-01-05', '2026-01-12'] } });
  expect(changed.trend).toMatchObject({ first: { periods: ['2026-01-12', '2026-01-19'] } });
  expect(changedPerDay.rows[0]).toMatchObject({ period: '2026-01-05', partial: true, values: { total: 0 } });
});

test('thePeriodInProgressIsLeftOutOfTheDailyRateTrend', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    { period: 'weekly', since: '2026-04-06', until: '2026-05-24' },
    NOW,
  );

  const { trend, rows } = metricOf(dashboard, 'changed', true);
  expect(rows[rows.length - 1]).toMatchObject({ period: '2026-05-18', inProgress: true });
  expect(trend).toMatchObject({ last: { periods: ['2026-05-04', '2026-05-11'] } });
});

test('aPeriodWithoutWorkingDaysHasNoValueAndIsLeftOutOfTheTrend', async () => {
  const weekend = '2026-01-03T10:00:00Z';
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit(weekend, 4, 0)] }) }),
    { period: 'weekly', since: '2026-01-03', until: '2026-02-28', workSchedule: WEEKDAYS },
    NOW,
  );

  const { rows, trend } = metricOf(dashboard, 'changed', true);
  expect(rows[0]).toEqual({
    period: '2025-12-29',
    since: '2026-01-03',
    until: '2026-01-04',
    n: 1,
    values: {},
    partial: true,
    noCountedDays: true,
  });
  expect(trend).toMatchObject({ first: { periods: ['2026-01-05', '2026-01-12'] } });
});

test('aRangeWithoutWorkingDaysHasNoSingleDailyRate', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    { period: 'overall', since: '2026-03-07', until: '2026-03-08', workSchedule: WEEKDAYS },
    NOW,
  );

  expect(metricOf(dashboard, 'changed', true).singleValue).toEqual({
    n: 0,
    values: {},
    noCountedDays: true,
  });
});

test('commitsCarryATotalPerPeriodARangeValueAndATrend', async () => {
  const growing = [1, 2, 3, 4, 5, 6].flatMap((count, index) =>
    Array.from({ length: count }, () => commit(`2025-${String(index + 1).padStart(2, '0')}-10T10:00:00Z`, 1, 0)),
  );
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: growing }) }),
    { period: 'monthly', since: '2025-01-01', until: '2025-06-30' },
    NOW,
  );

  const metric = metricById(dashboard, 'commits');
  expect(metric.unit).toBe('commits');
  expect(metric.rows.map((row) => row.values['total'])).toEqual([1, 2, 3, 4, 5, 6]);
  expect(metric.singleValue.values['total']).toBe(21);
  expect(metric.trend).toMatchObject({ verdict: 'rising' });
  expect(metricById(dashboard, 'commitsPerDay').trend).toMatchObject({ verdict: 'rising' });
});

test('theDailyRateOfCommitsCountsWorkingDaysAndHasAGapWithoutThem', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-01-03T10:00:00Z', 4, 0)] }) }),
    { period: 'weekly', since: '2026-01-03', until: '2026-01-16', workSchedule: WEEKDAYS },
    NOW,
  );

  const { rows, unit, singleValue } = metricById(dashboard, 'commitsPerDay');
  expect(unit).toBe('commits/day');
  expect(rows.map((row) => row.values['total'])).toEqual([undefined, 0, 0]);
  expect(rows[0]).toMatchObject({ noCountedDays: true });
  expect(singleValue.values['total']).toBe(1 / 10);
});
