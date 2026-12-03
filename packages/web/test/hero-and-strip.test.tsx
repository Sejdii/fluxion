import type { Dashboard, DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.js';
import { Rail } from '../src/Rail.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

function summary(n: number, values: Record<string, number | null>, lowSample = false): DashboardSummary {
  return lowSample ? { n, values, lowSample: true } : { n, values };
}

const waiting: DashboardMetric = {
  id: 'reviewWaitingTime',
  unit: 'hours',
  rows: [{ period: '2026-10', n: 40, values: { median: 20, p90: 40 } }],
  trend: noTrend,
  summary: summary(40, { median: 20, p90: 40 }),
};

const comments: DashboardMetric = {
  id: 'comments',
  rows: [{ period: '2026-10', n: 10, values: { median: 2, p90: 4, total: 20 } }],
  trend: noTrend,
  summary: summary(10, { median: 2, p90: 4, total: 20 }),
};

const lowSampleWaiting: DashboardMetric = { ...waiting, summary: summary(3, { median: 1, p90: 1 }, true) };

function detail(metric: DashboardMetric, overrides: Partial<Dashboard> = {}): string {
  const dashboard: Dashboard = { period: 'monthly', range: { since: '2026-10-23', until: '2026-11-22' }, n: 40, fetchedAt: '2026-11-22T10:00:00Z', lowSampleThreshold: 5, dayPeriodMaxMonths: 12, repositories: ['acme/app'], metrics: [metric], ...overrides };
  return renderToStaticMarkup(<Detail dashboard={dashboard} metric={metric} />);
}

function rail(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Rail metrics={[metric]} selectedId={metric.id} onSelect={() => undefined} loading={false} />);
}

test('theHeroShowsTheHeadlineValueOfTheRange', () => {
  expect(detail(waiting)).toContain('<span class="range-value num">20h</span>');
});

test('theHeroShowsTheHelpLineOfTheMetric', () => {
  expect(detail(waiting)).toContain('median, ready for review → first response');
});

test('theHeroComparesNothingWithAPreviousRange', () => {
  const markup = detail(waiting);

  expect(markup).not.toContain('previous range');
  expect(markup).not.toContain('hero-change');
});

test('theHeroSaysWorkingHoursWhenAWorkScheduleIsSet', () => {
  const markup = detail(waiting, { workSchedule: { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'UTC' } });

  expect(markup).toContain('working hours');
});

test('theStripDoesNotRepeatTheMedian', () => {
  expect(detail(waiting)).not.toContain('aria-label="Median"');
});

test('theStripShowsP90AsAPlainValue', () => {
  expect(detail(waiting)).toMatch(/<div role="group" aria-label="p90" class="stat"><span class="stat-label">p90<\/span><span class="stat-value num">40h<\/span><\/div>/);
});

test('theStripShowsMergedPrsAsAPlainValue', () => {
  expect(detail(waiting)).toMatch(/<div role="group" aria-label="Merged PRs \(n\)" class="stat"><span class="stat-label">Merged PRs \(n\)<\/span><span class="stat-value num">40<\/span><\/div>/);
});

test('theStripShowsTheCommentTotalAsAPlainValue', () => {
  expect(detail(comments)).toMatch(/<div role="group" aria-label="Total" class="stat"><span class="stat-label">Total<\/span><span class="stat-value num">20<\/span><\/div>/);
});

test('theP90StatisticKeepsItsLowSampleNote', () => {
  expect(detail(lowSampleWaiting)).toMatch(/aria-label="p90".*<span class="stat-note">low sample<\/span>/);
});

test('theRailKeepsTheLowSampleNote', () => {
  expect(rail(lowSampleWaiting)).toContain('<span class="card-note">low sample</span>');
});

test('theRailShowsNoNoteForAnOrdinarySample', () => {
  expect(rail(waiting)).not.toContain('card-note');
});
