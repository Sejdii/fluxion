import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aSummary } from '#test/builders/summary.ts';

const current = { period: '2026-10', n: 5, inProgress: true as const };

export const size = aDashboardMetric({ rows: [aDashboardRow({ ...current, values: { median: 30, p90: 50 } })] });

export const merged = aDashboardMetric({
  statistics: ['total'],
  unit: 'PRs',
  rows: [aDashboardRow({ ...current, values: { total: 5 } })],
});

export const comments = aDashboardMetric({
  statistics: ['median', 'p90', 'total'],
  rows: [aDashboardRow({ ...current, values: { median: 3, p90: 5, total: 15 } })],
  singleValue: aSummary({ values: { median: 3, p90: 5, total: 15 } }),
});
