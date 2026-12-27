import type { DashboardMetric } from '../../src/domain/features/dashboard/dashboard-query.ts';
import type { PullRequestMetricPanel } from '../../src/domain/metrics/metric-panels.ts';

type Kind = PullRequestMetricPanel['kind'];

export function panelOf<K extends Kind>(
  metric: Pick<DashboardMetric, 'panels'> | undefined,
  kind: K,
): Extract<PullRequestMetricPanel, { kind: K }> | undefined {
  const panels = metric?.panels as PullRequestMetricPanel[] | undefined;
  return panels?.find((panel): panel is Extract<PullRequestMetricPanel, { kind: K }> => panel.kind === kind);
}
