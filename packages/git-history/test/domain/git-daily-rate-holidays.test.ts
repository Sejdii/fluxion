import { expect, test } from 'vitest';
import { parseWorkSchedule } from '@fluxion/insight';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, NOW, ports, repository, holidaysOf, historyOf } from '#test/domain/git-read.ts';

async function dailyRateOf(since: string, until: string, holidays: string, holidayCountry?: string) {
  const request = {
    metric: 'linesChanged',
    statistic: 'perDay',
    period: 'monthly',
    since,
    until,
    workSchedule: parseWorkSchedule({ holidays, holidayCountry, timeZone: 'UTC' }),
  };
  const gitPorts = ports({ history: historyOf({ [repository.path]: [commit('2026-03-10T10:00:00Z', 40, 2)] }) });
  const publicHolidays = holidaysOf({ PL: ['2026-03-10'] });
  return (await queryGitMetric({ ...gitPorts, publicHolidays }, request, NOW)).rows[0];
}

test('theDailyRateDoesNotCountHolidays', async () => {
  expect(await dailyRateOf('2026-03-01', '2026-03-31', '2026-03-09')).toMatchObject({ value: 2, changed: 42 });
});

test('aPeriodOfHolidaysOnlyHasNoDailyRate', async () => {
  expect((await dailyRateOf('2026-03-09', '2026-03-10', '2026-03-09,2026-03-10'))?.value).toBeUndefined();
});

test('theDailyRateDoesNotCountPublicHolidays', async () => {
  expect(await dailyRateOf('2026-03-09', '2026-03-11', '2026-03-09', 'PL')).toMatchObject({ value: 42 });
});

test('aPublicHolidayHasNoDayPeriodAndItsCommitsBelongToTheWorkingDayBefore', async () => {
  const request = {
    metric: 'linesChanged',
    statistic: 'total',
    period: 'daily',
    since: '2026-03-09',
    until: '2026-03-11',
    workSchedule: parseWorkSchedule({ holidayCountry: 'PL', timeZone: 'UTC' }),
  };
  const gitPorts = ports({ history: historyOf({ [repository.path]: [commit('2026-03-10T10:00:00Z', 40, 2)] }) });
  const publicHolidays = holidaysOf({ PL: ['2026-03-10'] });

  const { rows } = await queryGitMetric({ ...gitPorts, publicHolidays }, request, NOW);

  expect(rows.map(({ period, n }) => [period, n])).toEqual([
    ['2026-03-09', 1],
    ['2026-03-11', 0],
  ]);
});
