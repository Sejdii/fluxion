import { expect, test } from 'vitest';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, NOW, ports, repository, WEEKDAYS, historyOf } from '#test/domain/git-read.ts';

test('theSizeOfADayIncludesTheNonWorkingDaysAfterIt', async () => {
  const friday = commit('2026-03-13T10:00:00Z', 4, 0);
  const saturday = commit('2026-03-14T10:00:00Z', 3, 1);
  const request = {
    metric: 'totalLines',
    statistic: 'total',
    period: 'daily',
    since: '2026-03-13',
    until: '2026-03-16',
    workSchedule: WEEKDAYS,
  };

  const result = await queryGitMetric(
    ports({ history: historyOf({ [repository.path]: [friday, saturday] }) }),
    request,
    NOW,
  );

  expect(result.rows.map(({ period, value, change }) => [period, value, change])).toEqual([
    ['2026-03-13', 6, 6],
    ['2026-03-16', 6, 0],
  ]);
});
