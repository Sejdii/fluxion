import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { type WorkSchedule } from '@fluxion/insight';
import { InMemoryGitHistorySource, type CommitActivity } from '#src/domain/index.ts';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';

const NOW = new Date('2026-05-20T10:00:00Z');
const repository = { path: '/work/app', name: 'acme/app' };

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

const EARLIER_YEAR = commit('2025-01-01T10:00:00Z', 1, 1);

async function query(commits: CommitActivity[] = [EARLIER_YEAR], request: Record<string, unknown> = {}) {
  const history = new InMemoryGitHistorySource();
  history.set(repository.path, commits);
  const ports = {
    history,
    repositories: { find: () => Promise.resolve([repository]) },
    publicHolidays: new InMemoryPublicHolidays(),
  };
  return queryGitMetric(
    ports,
    {
      metric: 'linesChanged',
      statistic: 'total',
      period: 'overall',
      since: '2026-01-01',
      until: '2026-12-31',
      ...request,
    },
    NOW,
  );
}

test('aCommitWithoutLinesStillCountsAsACommit', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 0, 0), commit('2026-03-11T10:00:00Z', 3, 1)]);

  expect(result.rows[0]).toMatchObject({ n: 2, value: 4, added: 3, deleted: 1, changed: 4 });
});

test('anEmptyPeriodHasAZeroTotalNotAMissingValue', async () => {
  const result = await query(undefined, { period: 'monthly', since: '2026-03-01', until: '2026-03-31' });

  expect(result.rows).toEqual([{ period: '2026-03', n: 0, value: 0, added: 0, deleted: 0, changed: 0 }]);
});

test('weeksStartOnMonday', async () => {
  const result = await query([commit('2026-03-15T10:00:00Z', 1, 0), commit('2026-03-16T10:00:00Z', 2, 0)], {
    period: 'weekly',
    since: '2026-03-09',
    until: '2026-03-22',
  });

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([
    ['2026-03-09', 1],
    ['2026-03-16', 2],
  ]);
});

test('theResultCarriesTheLinesUnit', async () => {
  expect((await query()).unit).toBe('lines');
});

test('theCurrentPeriodIsMarkedInProgress', async () => {
  const result = await query(undefined, { period: 'monthly', since: '2026-05-01', until: '2026-05-20' });

  expect(result.rows[0]).toMatchObject({ period: '2026-05', inProgress: true });
});

test('aRepositoryTheHistoryKnowsNothingAboutHasNoCommits', async () => {
  const ports = {
    history: new InMemoryGitHistorySource(),
    repositories: { find: () => Promise.resolve([repository]) },
    publicHolidays: new InMemoryPublicHolidays(),
  };

  const result = await queryGitMetric(ports, { metric: 'linesChanged', statistic: 'total', period: 'overall' }, NOW);

  expect(result.rows[0]).toMatchObject({ n: 0, value: 0 });
});

const WEEKDAYS: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};
const perDay = { statistic: 'perDay' };

test('theDailyRateDividesTheLinesByEveryCalendarDayWithoutAWorkSchedule', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 50, 12)], {
    ...perDay,
    period: 'monthly',
    since: '2026-03-01',
    until: '2026-03-31',
  });

  expect(result.unit).toBe('lines/day');
  expect(result.rows).toEqual([{ period: '2026-03', n: 1, value: 2, added: 50, deleted: 12, changed: 62 }]);
});

test('theDailyRateDividesByTheWorkingDaysOfTheSchedule', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 40, 4)], {
    ...perDay,
    period: 'monthly',
    since: '2026-03-01',
    until: '2026-03-31',
    workSchedule: WEEKDAYS,
  });

  expect(result.rows[0]).toMatchObject({ value: 2, changed: 44 });
});

test('theDailyRateIsTheExactQuotient', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 10, 0)], {
    ...perDay,
    period: 'monthly',
    since: '2026-03-01',
    until: '2026-03-31',
  });

  expect(result.rows[0]?.value).toBeCloseTo(10 / 31, 10);
});

test('theDailyRateFollowsThePartAndKeepsTheTotalsBesideIt', async () => {
  const commits = [commit('2026-03-10T10:00:00Z', 31, 62)];
  const march = { ...perDay, period: 'monthly', since: '2026-03-01', until: '2026-03-31' };

  const rowOf = async (part: string) => (await query(commits, { ...march, options: { part } })).rows[0];

  expect(await rowOf('added')).toMatchObject({ value: 1, changed: 93 });
  expect(await rowOf('deleted')).toMatchObject({ value: 2 });
  expect(await rowOf('changed')).toMatchObject({ value: 3 });
});

test('aFirstPeriodStartingMidPeriodDividesByItsDaysInsideTheRange', async () => {
  const result = await query([commit('2026-03-20T10:00:00Z', 32, 0)], {
    ...perDay,
    period: 'monthly',
    since: '2026-03-16',
    until: '2026-04-30',
  });

  expect(result.rows[0]).toMatchObject({ period: '2026-03', value: 2 });
});

test('thePeriodInProgressDividesByTheDaysElapsedWithTodayAsAFullDay', async () => {
  const result = await query([commit('2026-05-02T10:00:00Z', 40, 0)], {
    ...perDay,
    period: 'monthly',
    since: '2026-05-01',
    until: '2026-05-31',
  });

  expect(result.rows[0]).toMatchObject({ period: '2026-05', inProgress: true, value: 2 });
});

test('aPeriodWithoutDaysToDivideByHasNoValueInsteadOfZero', async () => {
  const result = await query([commit('2026-03-07T10:00:00Z', 5, 5)], {
    ...perDay,
    period: 'weekly',
    since: '2026-03-07',
    until: '2026-03-15',
    workSchedule: WEEKDAYS,
  });

  expect(result.rows[0]).toEqual({
    period: '2026-03-02',
    n: 1,
    noCountedDays: true,
    added: 5,
    deleted: 5,
    changed: 10,
  });
  expect(result.rows[1]).toMatchObject({ period: '2026-03-09', value: 0 });
});

test('aRangeWithoutDaysToDivideByHasNoSingleValue', async () => {
  const result = await query(undefined, {
    ...perDay,
    since: '2026-03-07',
    until: '2026-03-08',
    workSchedule: WEEKDAYS,
  });

  expect(result.rows).toEqual([{ period: 'overall', n: 0, noCountedDays: true, added: 0, deleted: 0, changed: 0 }]);
});

test('theDailyRateOfARangeIsItsTotalOverAllItsDays', async () => {
  const result = await query([commit('2026-02-10T10:00:00Z', 59, 0)], {
    ...perDay,
    since: '2026-02-01',
    until: '2026-03-31',
  });

  expect(result.rows[0]).toMatchObject({ period: 'overall', value: 1 });
});

test('commitsOnANonWorkingDayCountForTheWorkingDayBeforeUnderTheDayPeriod', async () => {
  const result = await query([commit('2026-03-14T10:00:00Z', 7, 0), commit('2026-03-13T10:00:00Z', 3, 0)], {
    ...perDay,
    period: 'daily',
    since: '2026-03-13',
    until: '2026-03-16',
    workSchedule: WEEKDAYS,
  });

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([
    ['2026-03-13', 10],
    ['2026-03-16', 0],
  ]);
});

test('anUnknownStatisticListsTotalAndPerDay', async () => {
  await expect(query(undefined, { statistic: 'median' })).rejects.toThrow('Allowed: total, perDay');
});

test('theDayPeriodIsAcceptedOverMoreThanTwelveMonths', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 1, 0)], {
    ...perDay,
    period: 'daily',
    since: '2025-03-01',
    until: '2026-03-20',
  });

  expect(result.rows.length).toBeGreaterThan(365);
});

test('commitsDailyRateOfAPartialPeriodCountsOnlyItsDaysInsideTheRange', async () => {
  const commits = [commit('2026-03-30T10:00:00Z', 1, 0), commit('2026-03-31T10:00:00Z', 1, 0)];

  const result = await query(commits, {
    metric: 'commits',
    statistic: 'perDay',
    period: 'monthly',
    since: '2026-03-30',
    until: '2026-04-02',
  });

  expect(result.rows).toEqual([
    { period: '2026-03', n: 2, value: 1 },
    { period: '2026-04', n: 0, value: 0 },
  ]);
});

test('commitsDailyRateOfThePeriodInProgressCountsOnlyTheDaysUpToToday', async () => {
  const result = await query([commit('2026-05-01T10:00:00Z', 1, 0)], {
    metric: 'commits',
    statistic: 'perDay',
    period: 'monthly',
    since: '2026-05-01',
    until: '2026-05-31',
  });

  expect(result.rows).toEqual([{ period: '2026-05', n: 1, value: 1 / 20, inProgress: true }]);
});

test('theRevertRateOfEachPeriodComesWithItsRevertAndCommitCounts', async () => {
  const commits = [
    { ...commit('2026-03-10T10:00:00Z', 1, 0), isRevert: true },
    commit('2026-03-11T10:00:00Z', 1, 0),
    commit('2026-03-12T10:00:00Z', 1, 0),
    commit('2026-03-13T10:00:00Z', 1, 0),
  ];

  const result = await query(commits, {
    metric: 'revertRate',
    statistic: 'share',
    period: 'monthly',
    since: '2026-02-01',
    until: '2026-03-31',
  });

  expect(result.unit).toBe('share');
  expect(result.rows).toEqual([
    { period: '2026-02', n: 0 },
    { period: '2026-03', n: 4, value: 25, detail: '1 of 4 commits' },
  ]);
});

test('theRevertRateHasNoDailyRate', async () => {
  await expect(
    query([], {
      metric: 'revertRate',
      statistic: 'perDay',
      period: 'monthly',
      since: '2026-03-01',
      until: '2026-03-31',
    }),
  ).rejects.toThrow('does not support statistic "perDay"');
});

test('theRevertRateTakesNoPart', async () => {
  await expect(query([], { metric: 'revertRate', statistic: 'share', options: { part: 'added' } })).rejects.toThrow(
    'Option "part" works only with linesChanged',
  );
});
