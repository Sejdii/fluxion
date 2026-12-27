import type { AgentShareView } from '@fluxion/pull-requests';
import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { CommitShareView } from '@fluxion/git-history';

export type DrawnView = CommitShareView | AgentShareView;

export function drawnViewOf(metric: DashboardMetric): DrawnView | undefined {
  return metric.view as DrawnView | undefined;
}
