import { expect, test } from 'vitest';
import { parseWorkSchedule } from '@fluxion/insight';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, NOW, ports, repository } from '#test/domain/git-read.ts';

async function dailyRateOf(since: string, until: string, holidays: string) {
  const request = {
    metric: 'linesChanged',
    statistic: 'perDay',
    period: 'monthly',
    since,
    until,
    workSchedule: parseWorkSchedule({ holidays, timeZone: 'UTC' }),
  };
  const gitPorts = ports({ [repository.path]: [commit('2026-03-10T10:00:00Z', 40, 2)] });
  return (await queryGitMetric(gitPorts, request, NOW)).rows[0];
}

test('theDailyRateDoesNotCountHolidays', async () => {
  expect(await dailyRateOf('2026-03-01', '2026-03-31', '2026-03-09')).toMatchObject({ value: 2, changed: 42 });
});

test('aPeriodOfHolidaysOnlyHasNoDailyRate', async () => {
  expect((await dailyRateOf('2026-03-09', '2026-03-10', '2026-03-09,2026-03-10'))?.value).toBeUndefined();
});
