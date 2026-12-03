import type { ChangeSkip, Dashboard, DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

const previousRange = { since: '2026-09-23', until: '2026-10-22' };

function summary(n: number, values: Record<string, number | null>): DashboardSummary {
  return { n, values };
}

const waiting: DashboardMetric = {
  id: 'reviewWaitingTime',
  unit: 'hours',
  rows: [{ period: '2026-10', n: 40, values: { median: 20, p90: 40 } }],
  trend: noTrend,
  tiles: {
    current: summary(40, { median: 20, p90: 40 }),
    previous: summary(50, { median: 40, p90: 50 }),
    changes: { median: { percent: -50, current: 20, previous: 40 }, p90: { percent: 12, current: 40, previous: 50 }, n: { percent: -20, current: 40, previous: 50 } },
  },
};

const comments: DashboardMetric = {
  id: 'comments',
  rows: [{ period: '2026-10', n: 10, values: { median: 2, p90: 4, total: 20 } }],
  trend: noTrend,
  tiles: {
    current: summary(10, { median: 2, p90: 4, total: 20 }),
    previous: summary(10, { median: 1, p90: 2, total: 10 }),
    changes: { median: { percent: 100, current: 2, previous: 1 }, p90: { percent: 100, current: 4, previous: 2 }, total: { percent: 100, current: 20, previous: 10 }, n: { percent: 0, current: 10, previous: 10 } },
  },
};

function skippedTotal(skip: ChangeSkip): DashboardMetric {
  return { id: 'prsMerged', rows: [{ period: '2026-10', n: 6, values: { total: 6 } }], trend: noTrend, tiles: { current: summary(6, { total: 6 }), previous: summary(5, { total: 5 }), changes: { total: skip, n: skip } } };
}

function detail(metric: DashboardMetric, overrides: Partial<Dashboard> = {}): string {
  const dashboard: Dashboard = { period: 'monthly', range: { since: '2026-10-23', until: '2026-11-22' }, previousRange, n: 40, fetchedAt: '2026-11-22T10:00:00Z', lowSampleThreshold: 5, dayPeriodMaxMonths: 12, repositories: ['acme/app'], metrics: [metric], ...overrides };
  return renderToStaticMarkup(<Detail dashboard={dashboard} metric={metric} notice={null} />);
}

test('theHeroShowsTheHeadlineValueOfTheRange', () => {
  expect(detail(waiting)).toContain('<span class="range-value num">20h</span>');
});

test('theHeroShowsTheHelpLineOfTheMetric', () => {
  expect(detail(waiting)).toContain('median, ready for review → first response');
});

test('theHeroWordsTheChangeAgainstThePreviousRange', () => {
  expect(detail(waiting)).toMatch(/class="hero-change change-good"[^>]*>50% faster than the previous range</);
});

test('theHeroSaysWorkingHoursWhenAWorkScheduleIsSet', () => {
  const markup = detail(waiting, { workSchedule: { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'UTC' } });

  expect(markup).toContain('working hours');
});

test('theStripDoesNotRepeatTheMedian', () => {
  expect(detail(waiting)).not.toContain('aria-label="Median"');
});

test('theStripShowsP90WithAWordedChange', () => {
  expect(detail(waiting)).toMatch(/aria-label="p90".*40h.*12% slower/);
});

test('theStripShowsMergedPrsWithAWordedChange', () => {
  expect(detail(waiting)).toMatch(/aria-label="Merged PRs \(n\)".*40.*20% fewer/);
});

test('theStripShowsTheCommentTotal', () => {
  expect(detail(comments)).toMatch(/aria-label="Total".*20.*100% more/);
});

test('aSkippedHeadlineChangeIsNotWordedButKeepsItsReason', () => {
  const markup = detail(skippedTotal({ skipped: 'previousLowSample' }));

  expect(markup).not.toContain('than the previous range');
  expect(markup).toContain('aria-label="No comparison: the previous range had fewer than 5 merged PRs."');
});
