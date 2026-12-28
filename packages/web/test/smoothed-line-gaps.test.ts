import { expect, test } from 'vitest';
import { chartTrendOf } from '#src/trend.ts';
import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aTrend } from '#test/builders/trend.ts';

const rows = Array.from({ length: 6 }, (_, index) => aDashboardRow({ period: `2026-0${index + 1}` }));

test('theSmoothedLineLeavesAGapAtEveryPeriodWithoutAPoint', () => {
  const smoothed = [
    { period: '2026-02', value: 13 },
    { period: '2026-03', value: 12.5 },
    { period: '2026-05', value: 11 },
  ];
  const gappy = aDashboardMetric({ rows, trend: aTrend({ smoothed }) });

  expect(chartTrendOf(gappy, 'monthly').smoothed).toEqual([null, 13, 12.5, null, 11, null]);
});
