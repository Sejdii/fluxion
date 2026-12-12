import { expect, test } from 'vitest';
import {
  groupOf,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type CommitActivity,
  type GitHistorySource,
  type GitRepositoryFinder,
  type GitDashboard,
  type GroupReadRequest,
  type WorkSchedule,
} from '../../../src/index.js';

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

function queryGitDashboard(
  gitPorts: { history: GitHistorySource; repositories: GitRepositoryFinder },
  request: GroupReadRequest,
  now: Date,
): Promise<GitDashboard> {
  const pullRequests = new InMemoryPullRequestSource();
  const read = groupOf('git')?.read;
  if (!read) throw new Error('The git group is not registered');
  return read(request, {
    pullRequests,
    repositories: { find: () => Promise.resolve([]) },
    migrations: [],
    exports: new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    gitHistory: gitPorts.history,
    gitRepositories: gitPorts.repositories,
    now: () => now,
  }) as Promise<GitDashboard>;
}

const EARLIER = commit('2025-01-01T10:00:00Z', 1, 1);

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
  const unavailable = ports({ [repository.path]: [EARLIER] });
  unavailable.history.failWith(repository.path, 'noGit');

  await expect(queryGitDashboard(unavailable, request, NOW)).rejects.toThrow('acme/app needs git');
});

test('theDayPeriodNeedsARangeOfAtMostTheDayPeriodLimit', async () => {
  const history = ports({ [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 1)] });

  await expect(
    queryGitDashboard(history, { period: 'daily', since: '2025-01-01', until: '2026-01-01' }, NOW),
  ).rejects.toThrow('The day period needs a range of at most 12 months');
});

const WEEKDAYS: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};

test('everyPartCarriesTheDailyRateOfEveryPeriodBesideTheTotal', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [commit('2026-02-10T10:00:00Z', 20, 8)] }),
    request,
    NOW,
  );

  const rates = (part: 'changed' | 'added' | 'deleted') =>
    dashboard.parts[part].perDay.rows.map((row) => [row.period, row.values['perDay']]);
  expect(rates('changed')).toEqual([
    ['2026-01', 0],
    ['2026-02', 1],
    ['2026-03', 0],
    ['2026-04', 0],
  ]);
  expect(rates('added')[1]).toEqual(['2026-02', 20 / 28]);
  expect(rates('deleted')[1]).toEqual(['2026-02', 8 / 28]);
  expect(dashboard.parts.changed.rows[1]?.values['total']).toBe(28);
  expect(dashboard.parts.changed.perDay.unit).toBe('lines/day');
});

test('theDailyRateOfTheRangeIsItsTotalOverAllItsDaysNotAnAverageOfRates', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [commit('2026-02-10T10:00:00Z', 120, 0)] }),
    request,
    NOW,
  );

  expect(dashboard.parts.changed.perDay.singleValue).toMatchObject({ n: 1, values: { perDay: 1 } });
  const rates = dashboard.parts.changed.perDay.rows.map((row) => row.values['perDay'] as number);
  expect(rates.reduce((sum, rate) => sum + rate, 0) / rates.length).not.toBe(1);
});

test('aPartialPeriodTakesPartInTheDailyRateTrendButNotInTheTotalTrend', async () => {
  const weeks = { period: 'weekly', since: '2026-01-07', until: '2026-02-28' };
  const dashboard = await queryGitDashboard(ports({ [repository.path]: [EARLIER] }), weeks, NOW);

  const { changed } = dashboard.parts;
  expect(changed.perDay.trend).toMatchObject({ first: { periods: ['2026-01-05', '2026-01-12'] } });
  expect(changed.trend).toMatchObject({ first: { periods: ['2026-01-12', '2026-01-19'] } });
  expect(changed.perDay.rows[0]).toMatchObject({ period: '2026-01-05', partial: true, values: { perDay: 0 } });
});

test('thePeriodInProgressIsLeftOutOfTheDailyRateTrend', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [EARLIER] }),
    { period: 'weekly', since: '2026-04-06', until: '2026-05-24' },
    NOW,
  );

  const { trend, rows } = dashboard.parts.changed.perDay;
  expect(rows[rows.length - 1]).toMatchObject({ period: '2026-05-18', inProgress: true });
  expect(trend).toMatchObject({ last: { periods: ['2026-05-04', '2026-05-11'] } });
});

test('aPeriodWithoutWorkingDaysHasNoValueAndIsLeftOutOfTheTrend', async () => {
  const weekend = '2026-01-03T10:00:00Z';
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [commit(weekend, 4, 0)] }),
    { period: 'weekly', since: '2026-01-03', until: '2026-02-28', workSchedule: WEEKDAYS },
    NOW,
  );

  const { rows, trend } = dashboard.parts.changed.perDay;
  expect(rows[0]).toEqual({
    period: '2025-12-29',
    n: 1,
    values: { perDay: null },
    partial: true,
    noCountedDays: true,
  });
  expect(trend).toMatchObject({ first: { periods: ['2026-01-05', '2026-01-12'] } });
});

test('aRangeWithoutWorkingDaysHasNoSingleDailyRate', async () => {
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [EARLIER] }),
    { period: 'overall', since: '2026-03-07', until: '2026-03-08', workSchedule: WEEKDAYS },
    NOW,
  );

  expect(dashboard.parts.changed.perDay.singleValue).toEqual({ n: 0, values: { perDay: null }, noCountedDays: true });
});
