import type { AgentShareView, DashboardMetric } from '@fluxion/core';
import type { CommitShareView } from '@fluxion/git-history';

export type DrawnView = CommitShareView | AgentShareView;

export function drawnViewOf(metric: DashboardMetric): DrawnView | undefined {
  return metric.view as DrawnView | undefined;
}
