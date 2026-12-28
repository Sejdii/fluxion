import { expect, test } from 'vitest';
import { chartTrendOf } from '#src/trend.ts';
import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';

const rows = Array.from({ length: 12 }, (_, index) =>
  aDashboardRow({
    period: `2026-${String(index + 1).padStart(2, '0')}`,
    n: 5,
    values: { median: 14 - index / 2, p90: 20 },
  }),
);

const fitted = aTrend({
  verdict: 'falling',
  percent: -38,
  first: { periods: ['2026-01', '2026-02', '2026-03'], value: 14 },
  last: { periods: ['2026-10', '2026-11', '2026-12'], value: 8.7 },
  fit: { from: { period: '2026-01', value: 14.2 }, to: { period: '2026-12', value: 7.9 } },
});

const metric = aDashboardMetric({
  ...presented('totalReviewTime'),
  unit: 'hours',
  rows,
  trend: fitted,
  singleValue: aSummary({ n: 60, values: { median: 11, p90: 20 } }),
});

test('theFitRunsFromTheFirstToTheLastIndexOfTheChart', () => {
  expect(chartTrendOf(metric, 'monthly').fit).toEqual({
    from: { index: 0, value: 14.2 },
    to: { index: 11, value: 7.9 },
  });
});

test('theSmoothedLineLeavesAGapAtEveryPeriodWithoutAPoint', () => {
  const smoothed = [
    { period: '2026-02', value: 13 },
    { period: '2026-03', value: 12.5 },
    { period: '2026-05', value: 11 },
  ];
  const gappy = { ...metric, rows: rows.slice(0, 6), trend: { ...fitted, smoothed } };

  expect(chartTrendOf(gappy, 'monthly').smoothed).toEqual([null, 13, 12.5, null, 11, null]);
});
