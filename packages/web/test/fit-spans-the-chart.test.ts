import type { DashboardMetric, Trend } from '@fluxion/core';
import { expect, test } from 'vitest';
import { chartTrendOf } from '../src/trend.js';
import { presented } from './presented.js';

const rows = Array.from({ length: 12 }, (_, index) => ({
  period: `2026-${String(index + 1).padStart(2, '0')}`,
  since: `2026-${String(index + 1).padStart(2, '0')}-01`,
  until: `2026-${String(index + 1).padStart(2, '0')}-28`,
  n: 5,
  values: { median: 14 - index / 2, p90: 20 },
}));

const fitted: Trend = {
  verdict: 'falling',
  percent: -38,
  first: { periods: ['2026-01', '2026-02', '2026-03'], value: 14 },
  last: { periods: ['2026-10', '2026-11', '2026-12'], value: 8.7 },
  smoothed: [],
  steps: [],
  fit: { from: { period: '2026-01', value: 14.2 }, to: { period: '2026-12', value: 7.9 } },
};

const metric: DashboardMetric = {
  ...presented('totalReviewTime'),
  unit: 'hours',
  rows,
  trend: fitted,
  singleValue: { n: 60, values: { median: 11, p90: 20 } },
};

test('theFitRunsFromTheFirstToTheLastIndexOfTheChart', () => {
  expect(chartTrendOf(metric, 'monthly').fit).toEqual({
    from: { index: 0, value: 14.2 },
    to: { index: 11, value: 7.9 },
  });
});
