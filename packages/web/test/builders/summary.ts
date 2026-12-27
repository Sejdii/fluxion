import type { GroupSummary as DashboardSummary } from '@fluxion/insight';

export function aSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return { n: 10, values: { median: 1, p90: 2 }, ...overrides };
}
