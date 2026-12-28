import { expect, test } from 'vitest';
import type { CommitActivity } from '#src/domain/index.ts';
import {
  commit,
  EARLIER,
  metricById,
  NOW,
  other,
  ports,
  queryGitDashboard,
  repository,
  historyOf,
  finding,
} from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };

function revertsIn(month: string, reverts: number, others: number): CommitActivity[] {
  return [
    ...Array.from({ length: reverts }, () => commit(`${month}-10T10:00:00Z`, 1, 0, true)),
    ...Array.from({ length: others }, () => commit(`${month}-11T10:00:00Z`, 1, 0)),
  ];
}

test('theRevertRateIsTheShareOfRevertCommitsPerPeriodAndOverTheRange', async () => {
  const dashboard = await queryGitDashboard(
    ports({
      history: historyOf({ [repository.path]: [...revertsIn('2026-01', 1, 3), ...revertsIn('2026-02', 0, 5)] }),
    }),
    request,
    NOW,
  );

  const metric = metricById(dashboard, 'revertRate');
  expect(metric.unit).toBe('share');
  expect(metric.rows.map((row) => [row.period, row.values['share'], row.detail])).toEqual([
    ['2026-01', 25, '1 of 4 commits'],
    ['2026-02', 0, '0 of 5 commits'],
    ['2026-03', undefined, undefined],
    ['2026-04', undefined, undefined],
  ]);
  expect(metric.singleValue).toMatchObject({ n: 9, values: { share: 11.1 }, detail: '1 of 9 commits' });
});

test('aPeriodWithOnlyRevertsHasARateOf100Percent', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: revertsIn('2026-01', 2, 0) }) }),
    request,
    NOW,
  );

  expect(metricById(dashboard, 'revertRate').rows[0]).toMatchObject({
    values: { share: 100 },
    detail: '2 of 2 commits',
  });
});

test('theRevertRateIsPooledOverRepositories', async () => {
  const dashboard = await queryGitDashboard(
    ports({
      history: historyOf({ [repository.path]: revertsIn('2026-01', 1, 0), [other.path]: revertsIn('2026-01', 0, 3) }),
      repositories: finding(repository, other),
    }),
    request,
    NOW,
  );

  expect(metricById(dashboard, 'revertRate').rows[0]).toMatchObject({
    values: { share: 25 },
    detail: '1 of 4 commits',
  });
});

test('periodsWithoutCommitsAreLeftOutOfTheRevertRateTrend', async () => {
  const months = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-06', '2025-07', '2025-08'];
  const commits = months.flatMap((month, index) => revertsIn(month, index, 10 - index));
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: commits }) }),
    { period: 'monthly', since: '2025-01-01', until: '2025-08-31' },
    NOW,
  );

  const metric = metricById(dashboard, 'revertRate');
  expect(metric.rows.find((row) => row.period === '2025-05')?.values['share']).toBeUndefined();
  expect(metric.trend).toMatchObject({ verdict: 'rising', first: { periods: ['2025-01', '2025-02'] } });
});

test('theRevertRateIsPartOfTheListOfMetrics', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    request,
    NOW,
  );

  expect(dashboard.metrics.map(({ id }) => id)).toContain('revertRate');
});
