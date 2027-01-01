import type { GitDashboard, GitDashboardMetric, GitDashboardRow } from '@fluxion/git-history';
import { monthOf } from '#test/builders/month.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';

export function aGitDashboardRow(overrides: Partial<GitDashboardRow> = {}): GitDashboardRow {
  const period = overrides.period ?? '2026-01';
  return { period, ...monthOf(period), n: 3, values: { total: 1 }, ...overrides };
}

export function aGitDashboardMetric(overrides: Partial<GitDashboardMetric> = {}): GitDashboardMetric {
  return {
    ...presented(overrides.id ?? 'commits'),
    unit: 'commits',
    statistics: ['total'],
    rows: [],
    singleValue: aSummary({ n: 3, values: { total: 1 } }),
    trend: aTrend(),
    ...overrides,
  };
}

export function aGitDashboard(overrides: Partial<GitDashboard> = {}): GitDashboard {
  return {
    period: 'monthly',
    range: { since: '2026-01-01', until: '2026-12-31' },
    n: 3,
    fetchedAt: '2026-12-31T10:00:00Z',
    dayPeriodMaxMonths: 12,
    dayHours: 24,
    repositories: ['acme/app'],
    metrics: [],
    panels: [],
    emptyMessage: 'No commits in this range',
    ...overrides,
  };
}
