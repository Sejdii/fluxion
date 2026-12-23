import { expect, test } from 'vitest';
import { commit, NOW, ports, queryGitDashboard, repository } from './git-read.js';

async function metricOf(id: string) {
  const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };
  const dashboard = await queryGitDashboard(
    ports({ [repository.path]: [commit('2026-01-10T10:00:00Z', 1, 0)] }),
    request,
    NOW,
  );
  return dashboard.metrics.find((metric) => metric.id === id);
}

test('aVariantCarriesItsOwnNameAndTheChartOfItsMetric', async () => {
  const metric = await metricOf('linesAddedPerDay');

  expect(metric?.presentation.name).toBe('Daily rate of lines added');
  expect(metric?.chart).toEqual({
    title: 'Lines of code',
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
