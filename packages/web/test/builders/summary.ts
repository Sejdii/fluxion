import type { DashboardSummary } from '@fluxion/core';

export function aSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return { n: 10, values: { median: 1, p90: 2 }, ...overrides };
}
