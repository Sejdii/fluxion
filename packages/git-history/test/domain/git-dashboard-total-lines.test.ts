import { expect, test } from 'vitest';
import type { CommitActivity } from '#src/domain/index.ts';
import { commit, metricById, NOW, ports, queryGitDashboard, repository, historyOf } from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-05-20' };

async function totalLines(commits: CommitActivity[], overrides: Partial<typeof request> = {}) {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: commits }) }),
    { ...request, ...overrides },
    NOW,
  );
  return metricById(dashboard, 'totalLines');
}

test('eachPeriodCarriesTheSizeAtItsEndAndTheNetChange', async () => {
  const metric = await totalLines([commit('2026-02-10T10:00:00Z', 10, 0), commit('2026-04-10T10:00:00Z', 1, 4)]);

  expect(metric.rows.map((row) => [row.period, row.values['total'], row.values['change']])).toEqual([
    ['2026-01', undefined, undefined],
    ['2026-02', 10, 10],
    ['2026-03', 10, 0],
    ['2026-04', 7, -3],
    ['2026-05', 7, 0],
  ]);
});

test('theSingleValueIsTheSizeAtTheEndOfTheRangeWithTheNetChangeOverIt', async () => {
  const before = commit('2025-12-01T10:00:00Z', 8, 0);

  const metric = await totalLines([before, commit('2026-02-10T10:00:00Z', 5, 1)]);

  expect(metric.singleValue.values).toEqual({ total: 12, change: 4 });
});

test('aRangeWithoutCommitsButEarlierHistoryIsFlat', async () => {
  const metric = await totalLines([commit('2025-12-01T10:00:00Z', 8, 0)]);

  expect(metric.rows.map((row) => row.values['total'])).toEqual([8, 8, 8, 8, 8]);
});

test('aRangeBeforeTheFirstCommitHasNothingToShow', async () => {
  const metric = await totalLines([commit('2026-05-01T10:00:00Z', 8, 0)], { until: '2026-04-30' });

  expect(metric.singleValue.values['total']).toBeUndefined();
});

test('periodsCutShortByTheRangeCountTowardsTheTrendAndThePeriodInProgressDoesNot', async () => {
  const months = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05'];
  const growing = months.map((month) => commit(`${month}-15T10:00:00Z`, 20, 0));

  const metric = await totalLines(growing, { since: '2025-11-10' });

  expect(metric.trend.verdict).toBe('rising');
  expect(metric.trend.verdict === 'rising' && [...metric.trend.first.periods, ...metric.trend.last.periods]).toEqual([
    '2025-11',
    '2025-12',
    '2026-03',
    '2026-04',
  ]);
});

test('aRiseInTotalLinesIsNeitherGoodNorBad', async () => {
  const metric = await totalLines([commit('2026-02-10T10:00:00Z', 1, 0)]);

  expect(metric.presentation.preference).toBe('neutral');
});

async function dashboardOfOneCommit() {
  return queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-02-10T10:00:00Z', 1, 0)] }) }),
    request,
    NOW,
  );
}

test('totalLinesSitsRightAfterLinesChanged', async () => {
  const dashboard = await dashboardOfOneCommit();

  const rail = [...dashboard.metrics].sort((a, b) => a.presentation.position - b.presentation.position);
  expect(rail.filter(({ id }) => !id.endsWith('PerDay') && !/Added|Deleted/.test(id)).map(({ id }) => id)).toEqual([
    'linesChanged',
    'totalLines',
    'commits',
    'revertRate',
    'agentCommits',
  ]);
});

test('totalLinesHasNoSwitches', async () => {
  expect(metricById(await dashboardOfOneCommit(), 'totalLines').chart).toBeUndefined();
});
