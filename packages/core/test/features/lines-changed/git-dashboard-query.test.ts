import { expect, test } from 'vitest';
import { InMemoryGitHistorySource, queryGitDashboard, type CommitActivity } from '../../../src/index.js';

const NOW = new Date('2026-05-20T10:00:00Z');
const repository = { path: '/work/app', name: 'acme/app' };
const other = { path: '/work/lib', name: 'acme/lib' };

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions };
}

function ports(commitsByPath: Record<string, CommitActivity[]>, repositories = [repository]) {
  const history = new InMemoryGitHistorySource();
  Object.entries(commitsByPath).forEach(([path, commits]) => history.set(path, commits));
  return { history, repositories: { find: () => Promise.resolve(repositories) } };
}

const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };

test('everyPartCarriesTheTotalsOfEveryPeriod', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [commit('2026-01-10T10:00:00Z', 5, 2), commit('2026-02-10T10:00:00Z', 1, 4)] }),
    request,
    NOW,
  );

  const totals = (part: 'changed' | 'added' | 'deleted') =>
    dashboard.parts[part].rows.map((row) => [row.period, row.values['total']]);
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
    ports({ [repository.path]: [commit('2026-01-10T10:00:00Z', 5, 2), commit('2026-02-10T10:00:00Z', 1, 4)] }),
    request,
    NOW,
  );

  expect(dashboard.parts.changed.singleValue).toMatchObject({ n: 2, values: { total: 12 } });
  expect(dashboard.parts.added.singleValue.values['total']).toBe(6);
  expect(dashboard.parts.deleted.singleValue.values['total']).toBe(6);
  expect(dashboard.n).toBe(2);
});

test('repositoriesArePooled', async () => {
  const dashboard = await queryGitDashboard(
    ports(
      {
        [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 0)],
        [other.path]: [commit('2026-01-11T10:00:00Z', 2, 0)],
      },
      [repository, other],
    ),
    request,
    NOW,
  );

  expect(dashboard.parts.added.rows[0]?.values['total']).toBe(3);
  expect(dashboard.repositories).toEqual(['acme/app', 'acme/lib']);
});

test('theTrendOfEachPartFollowsTheTotalRulesOfPullRequestsMerged', async () => {
  const growing = [1, 2, 3, 4, 5, 6].map((lines, index) =>
    commit(`2025-${String(index + 1).padStart(2, '0')}-10T10:00:00Z`, lines * 10, 0),
  );
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: growing }),
    { period: 'monthly', since: '2025-01-01', until: '2025-06-30' },
    NOW,
  );

  expect(dashboard.parts.added.trend).toMatchObject({ verdict: 'rising' });
  expect(dashboard.parts.deleted.trend).toMatchObject({ verdict: 'steady' });
});

function monthly(months: number[]): CommitActivity[] {
  return months.map((month, index) => commit(`2025-${String(index + 1).padStart(2, '0')}-10T10:00:00Z`, month, 0));
}

function endsOf(dashboard: Awaited<ReturnType<typeof queryGitDashboard>>): string[] {
  const { trend } = dashboard.parts.added;
  return trend.verdict === 'notEnoughPeriods' ? [] : [...trend.first.periods, ...trend.last.periods];
}

test('aPeriodInProgressIsMarkedAndLeftOutOfTheTrend', async () => {
  const commits = [...monthly([10, 10, 10, 10, 10, 10, 10, 10, 10, 10]), commit('2026-01-10T10:00:00Z', 999, 0)];
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: commits }),
    { period: 'monthly', since: '2025-01-01', until: '2026-05-20' },
    NOW,
  );

  const rows = dashboard.parts.added.rows;
  expect(rows[rows.length - 1]).toMatchObject({ period: '2026-05', inProgress: true });
  expect(endsOf(dashboard)).not.toContain('2026-05');
});

test('aPeriodOnlyPartlyInsideTheRangeIsMarkedPartialAndLeftOutOfTheTrend', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: monthly([900, 10, 10, 10, 10, 10, 10, 10, 10, 10]) }),
    { period: 'monthly', since: '2025-01-15', until: '2025-12-31' },
    NOW,
  );

  const rows = dashboard.parts.added.rows;
  expect(rows[0]).toMatchObject({ period: '2025-01', partial: true });
  expect(rows[1]?.partial).toBeUndefined();
  expect(endsOf(dashboard)).not.toContain('2025-01');
});

test('aUnavailableRepositoryFailsTheQueryWithItsReason', async () => {
  const unavailable = ports({ [repository.path]: [] });
  unavailable.history.failWith(repository.path, 'noGit');

  await expect(queryGitDashboard(unavailable, request, NOW)).rejects.toThrow('acme/app needs git');
});

test('theDayPeriodNeedsARangeOfAtMostTheDayPeriodLimit', async () => {
  const history = ports({ [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 1)] });

  await expect(
    queryGitDashboard(history, { period: 'daily', since: '2025-01-01', until: '2026-01-01' }, NOW),
  ).rejects.toThrow('The day period needs a range of at most 12 months');
});
