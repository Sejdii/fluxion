import type { DashboardMetric, DrawnView } from '@fluxion/core';

export function drawnViewOf(metric: DashboardMetric): DrawnView | undefined {
  return metric.view as DrawnView | undefined;
}
