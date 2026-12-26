import type { DashboardMetric } from '../src/features/dashboard/dashboard-query.js';
import type { PullRequestMetricPanel } from '../src/metrics/metric-panels.js';

type Kind = PullRequestMetricPanel['kind'];

export function panelOf<K extends Kind>(
  metric: Pick<DashboardMetric, 'panels'> | undefined,
  kind: K,
): Extract<PullRequestMetricPanel, { kind: K }> | undefined {
  const panels = metric?.panels as PullRequestMetricPanel[] | undefined;
  return panels?.find((panel): panel is Extract<PullRequestMetricPanel, { kind: K }> => panel.kind === kind);
}
