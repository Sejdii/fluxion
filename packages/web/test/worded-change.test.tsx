import type { Dashboard, DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

function summary(n: number, values: Record<string, number | null>): DashboardSummary {
  return { n, values };
}

function medianChange(id: string, percent: number): DashboardMetric {
  return {
    id,
    unit: 'hours',
    rows: [],
    trend: noTrend,
    tiles: { current: summary(40, { median: 20, p90: 40 }), previous: summary(50, { median: 40, p90: 50 }), changes: { median: { percent, current: 20, previous: 40 }, p90: { percent, current: 40, previous: 50 }, n: { percent: -20, current: 40, previous: 50 } } },
  };
}

function hero(metric: DashboardMetric): string {
  const dashboard: Dashboard = { period: 'monthly', range: { since: '2026-10-23', until: '2026-11-22' }, previousRange: { since: '2026-09-23', until: '2026-10-22' }, n: 40, fetchedAt: '2026-11-22T10:00:00Z', lowSampleThreshold: 5, dayPeriodMaxMonths: 12, repositories: ['acme/app'], metrics: [metric] };
  return renderToStaticMarkup(<Detail dashboard={dashboard} metric={metric} notice={null} />);
}

function heroChange(markup: string): string {
  return /class="hero-change ([^"]*)"[^>]*>([^<]*)</.exec(markup)?.slice(1).join(' ') ?? '';
}

test('aFallInWaitingTimeIsWordedAsFasterAndGood', () => {
  expect(heroChange(hero(medianChange('reviewWaitingTime', -50)))).toBe('change-good 50% faster than the previous range');
});

test('aRiseInWaitingTimeIsWordedAsSlowerAndBad', () => {
  expect(heroChange(hero(medianChange('totalReviewTime', 25)))).toBe('change-bad 25% slower than the previous range');
});

test('aRiseInPrSizeIsWordedAsLargerAndNeutral', () => {
  expect(heroChange(hero(medianChange('prSize', 50)))).toBe('change-neutral 50% larger than the previous range');
});

test('noChangeIsWordedAsUnchanged', () => {
  expect(heroChange(hero(medianChange('reviewers', 0)))).toBe('change-neutral unchanged from the previous range');
});
