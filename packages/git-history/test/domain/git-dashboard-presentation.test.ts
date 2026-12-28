import { expect, test } from 'vitest';
import { commit, NOW, ports, queryGitDashboard, repository, historyOf } from '#test/domain/git-read.ts';

async function metricOf(id: string) {
  const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 0)] }) }),
    request,
    NOW,
  );
  return dashboard.metrics.find((metric) => metric.id === id);
}

test('aVariantCarriesItsOwnNameAndTheChartOfItsMetric', async () => {
  const metric = await metricOf('linesAddedPerDay');

  expect(metric?.presentation.name).toBe('Daily rate of lines added');
  expect(metric?.chart).toEqual({
    title: 'Lines changed',
    dimensions: [
      { label: 'Lines', options: ['Changed', 'Added', 'Deleted'] },
      { label: 'Statistic', options: ['Total', 'Daily rate'] },
    ],
    ids: ['linesChanged', 'linesChangedPerDay', 'linesAdded', 'linesAddedPerDay', 'linesDeleted', 'linesDeletedPerDay'],
  });
});

test('aMetricWithoutVariantsIsGroupedWithItsDailyRate', async () => {
  expect((await metricOf('commits'))?.chart).toEqual({
    title: 'Commits',
    dimensions: [{ label: 'Statistic', options: ['Total', 'Daily rate'] }],
    ids: ['commits', 'commitsPerDay'],
  });
});

test.each([
  ['linesChanged', 'commits'],
  ['linesChangedPerDay', 'commits'],
  ['linesAddedPerDay', 'commits'],
  ['linesDeletedPerDay', 'commitsPerDay'],
])('choosingVariantsKeepsTheRailOrder %s %s', async (lines, commits) => {
  const chosen = [lines, commits, 'revertRate', 'agentCommits'];
  const metrics = await Promise.all(chosen.map(metricOf));

  const rail = [...metrics].reverse().sort((a, b) => (a?.presentation.position ?? 0) - (b?.presentation.position ?? 0));

  expect(rail.map((metric) => metric?.id)).toEqual(chosen);
});

test('revertRateIsViewedAsAShareOfCommits', async () => {
  expect((await metricOf('revertRate'))?.view).toEqual({
    kind: 'commitShare',
    countLabel: 'Revert commits',
    valueLabel: 'Rate',
  });
});
