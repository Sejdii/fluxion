import { expect, test } from 'vitest';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, EARLIER, finding, historyOf, NOW, other, ports, repository, WEEKDAYS } from '#test/domain/git-read.ts';

const TWO_WEEKS = { since: '2026-03-02', until: '2026-03-15' };
const QUERY = { metric: 'commits', statistic: 'weekdays', period: 'overall', ...TWO_WEEKS };
const at = (date: string) => commit(`${date}T10:00:00Z`, 1, 0);

async function ratesOf(dates: string[], request: Record<string, unknown> = {}) {
  const history = historyOf({ [repository.path]: [EARLIER, ...dates.map(at)] });
  const { weekdayRates } = await queryGitMetric(ports({ history }), { ...QUERY, ...request }, NOW);
  return weekdayRates;
}

test('theDailyRateOfAWeekdayIsItsTotalOverAllItsDaysInTheRange', async () => {
  const rates = await ratesOf(['2026-03-02', '2026-03-02', '2026-03-09']);

  expect(rates?.days.slice(0, 2)).toEqual([
    { weekday: 'mon', dayCount: 2, total: 3, dailyRate: 1.5 },
    { weekday: 'tue', dayCount: 2, total: 0, dailyRate: 0 },
  ]);
});

test('aWeekdayThatDoesNotOccurInTheRangeHasNoDailyRate', async () => {
  const rates = await ratesOf([], { since: '2026-03-02', until: '2026-03-02' });

  expect(rates?.days.slice(0, 2)).toEqual([
    { weekday: 'mon', dayCount: 1, total: 0, dailyRate: 0 },
    { weekday: 'tue', dayCount: 0, total: 0 },
  ]);
});

test('daysAfterTodayAreNotCounted', async () => {
  const rates = await ratesOf([], { since: '2026-05-18', until: '2026-05-31' });

  expect(rates?.days.map(({ dayCount }) => dayCount)).toEqual([1, 1, 1, 0, 0, 0, 0]);
});

test('withoutAWorkScheduleAllSevenDaysAreReadInUtc', async () => {
  const history = historyOf({ [repository.path]: [EARLIER, commit('2026-03-03T00:30:00+02:00', 1, 0)] });

  const { weekdayRates } = await queryGitMetric(ports({ history }), QUERY, NOW);

  expect(weekdayRates?.days.map(({ weekday, total }) => [weekday, total])).toEqual([
    ['mon', 1],
    ['tue', 0],
    ['wed', 0],
    ['thu', 0],
    ['fri', 0],
    ['sat', 0],
    ['sun', 0],
  ]);
  expect(weekdayRates?.nonWorking).toBeUndefined();
});

test('theWeekdayFollowsTheWorkScheduleTimeZone', async () => {
  const history = historyOf({ [repository.path]: [EARLIER, commit('2026-03-02T23:30:00Z', 1, 0)] });
  const workSchedule = { ...WEEKDAYS, timeZone: 'Europe/Warsaw' };
  const query = { ...QUERY, workSchedule };

  const { weekdayRates } = await queryGitMetric(ports({ history }), query, NOW);

  expect(weekdayRates?.days.map(({ total }) => total)).toEqual([0, 1, 0, 0, 0]);
});

test('commitsOnNonWorkingDaysAreLeftOutAndCounted', async () => {
  const rates = await ratesOf(['2026-03-06', '2026-03-07', '2026-03-08'], { workSchedule: WEEKDAYS });

  expect(rates?.days.map(({ weekday, total }) => [weekday, total])).toEqual([
    ['mon', 0],
    ['tue', 0],
    ['wed', 0],
    ['thu', 0],
    ['fri', 1],
  ]);
  expect(rates?.nonWorking).toBe(2);
});

test('holidaysAreNotCountedAsDaysAndTheirCommitsAreNotMoved', async () => {
  const workSchedule = { ...WEEKDAYS, holidays: ['2026-03-09'] };

  const rates = await ratesOf(['2026-03-02', '2026-03-09'], { workSchedule });

  expect(rates?.days[0]).toEqual({ weekday: 'mon', dayCount: 1, total: 1, dailyRate: 1 });
  expect(rates?.nonWorking).toBe(1);
});

test('severalRepositoriesArePooled', async () => {
  const history = historyOf({ [repository.path]: [at('2026-03-02')], [other.path]: [at('2026-03-09')] });
  const gitPorts = ports({ history, repositories: finding(repository, other) });

  const { weekdayRates } = await queryGitMetric(gitPorts, QUERY, NOW);

  expect(weekdayRates?.days[0]).toEqual({ weekday: 'mon', dayCount: 2, total: 2, dailyRate: 1 });
});

test('weekdaysWorkOnlyWithTheOverallPeriod', async () => {
  await expect(ratesOf([], { period: 'monthly' })).rejects.toThrow('works only with the "overall" period');
});

async function linesRatesOf(options: { part?: string } = {}, request: Record<string, unknown> = {}) {
  const commits = [EARLIER, commit('2026-03-02T10:00:00Z', 6, 4), commit('2026-03-07T10:00:00Z', 30, 20)];
  const history = historyOf({ [repository.path]: commits });
  const query = { ...QUERY, metric: 'linesChanged', options, ...request };
  return queryGitMetric(ports({ history }), query, NOW);
}

test.each([
  { options: {}, total: 10 },
  { options: { part: 'changed' }, total: 10 },
  { options: { part: 'added' }, total: 6 },
  { options: { part: 'deleted' }, total: 4 },
])('thePartSelectsTheLinesOfEachWeekday $options', async ({ options, total }) => {
  const { unit, weekdayRates } = await linesRatesOf(options);

  expect(unit).toBe('lines/day');
  expect(weekdayRates?.days[0]).toEqual({ weekday: 'mon', dayCount: 2, total, dailyRate: total / 2 });
});

test('theLinesOnNonWorkingDaysAreLeftOutAndCountedAsLines', async () => {
  const { weekdayRates } = await linesRatesOf({ part: 'added' }, { workSchedule: WEEKDAYS });

  expect(weekdayRates?.nonWorking).toBe(30);
});

test('aMetricWithoutADailyRateHasNoWeekdayBreakdown', async () => {
  await expect(ratesOf([], { metric: 'revertRate' })).rejects.toThrow('does not support statistic');
});
