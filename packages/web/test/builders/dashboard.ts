import type { Dashboard } from '@fluxion/pull-requests';
import type { GroupMetric as DashboardMetric, GroupRow as DashboardRow } from '@fluxion/insight';
import { monthOf } from '#test/builders/month.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';

export function aDashboardRow(overrides: Partial<DashboardRow> = {}): DashboardRow {
  const period = overrides.period ?? '2026-01';
  return { period, ...monthOf(period), n: 10, values: { median: 1, p90: 2 }, ...overrides };
}

export function aDashboardMetric(overrides: Partial<DashboardMetric> = {}): DashboardMetric {
  return {
    ...presented(overrides.id ?? 'reviewWaitingTime'),
    statistics: ['median', 'p90'],
    rows: [],
    singleValue: aSummary(),
    trend: aTrend(),
    ...overrides,
  };
}

export function aDashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    period: 'monthly',
    range: { since: '2026-01-01', until: '2026-12-31' },
    n: 10,
    fetchedAt: '2026-12-31T10:00:00Z',
    lowSampleThreshold: 5,
    dayPeriodMaxMonths: 12,
    dayHours: 24,
    repositories: ['acme/app'],
    metrics: [],
    ...overrides,
  };
}
