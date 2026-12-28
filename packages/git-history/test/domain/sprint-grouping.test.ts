import { expect, test } from 'vitest';
import { NoSprintError, type WorkSchedule } from '@fluxion/insight';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, metricById, NOW, ports, queryGitDashboard, repository, historyOf } from '#test/domain/git-read.ts';

const sprint = { start: '2026-05-04', end: '2026-05-15' };
const RANGE = { since: '2026-05-04', until: '2026-05-31' };

async function commitRows(instants: string[], workSchedule?: WorkSchedule) {
  const commits = instants.map((instant) => commit(instant, 1, 0));
  const request = { metric: 'commits', statistic: 'total', period: 'sprint', sprint, ...RANGE, workSchedule };
  const result = await queryGitMetric(ports({ history: historyOf({ [repository.path]: commits }) }), request, NOW);
  return result.rows.map((row) => [row.period, row.value]);
}

test('aGitSprintQueryWithNoSprintSetIsAUsageError', async () => {
  const request = { metric: 'commits', statistic: 'total', period: 'sprint' };

  await expect(queryGitMetric(ports(), request, NOW)).rejects.toThrow(new NoSprintError());
});

test('commitsAreGroupedPerSprint', async () => {
  const instants = ['2026-05-05T10:00:00Z', '2026-05-16T10:00:00Z', '2026-05-18T10:00:00Z'];

  expect(await commitRows(instants)).toEqual([
    ['2026-05-04', 2],
    ['2026-05-18', 1],
  ]);
});

test('sprintBoundariesAreCalendarDatesInTheWorkScheduleTimeZone', async () => {
  const lateSunday = ['2026-05-17T23:30:00Z'];
  const auckland: WorkSchedule = { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'Pacific/Auckland' };

  expect([await commitRows(lateSunday), await commitRows(lateSunday, auckland)]).toEqual([
    [
      ['2026-05-04', 1],
      ['2026-05-18', 0],
    ],
    [
      ['2026-05-04', 0],
      ['2026-05-18', 1],
    ],
  ]);
});

test('theGitDashboardGroupsCommitsPerSprint', async () => {
  const commits = [commit('2026-05-06T10:00:00Z', 1, 0), commit('2026-05-20T10:00:00Z', 1, 0)];
  const request = { period: 'sprint', sprint, ...RANGE };

  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: commits }) }),
    request,
    NOW,
  );

  expect(metricById(dashboard, 'commits').rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-05-04', 1],
    ['2026-05-18', 1],
  ]);
});
