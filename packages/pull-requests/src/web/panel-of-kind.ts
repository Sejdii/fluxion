import type { Panel } from '@fluxion/insight';
import type { PullRequestMetricPanel, PullRequestPanel } from '@fluxion/pull-requests';

type DrawnPanel = PullRequestPanel | PullRequestMetricPanel;

export type ResultKind = PullRequestPanel['kind'];

export type MetricKind = PullRequestMetricPanel['kind'];

export type PanelOf<K extends ResultKind | MetricKind> = Extract<DrawnPanel, { kind: K }>;

export function panelOfKind<K extends ResultKind | MetricKind>(
  panels: readonly Panel[] | undefined,
  kind: K,
): PanelOf<K> | undefined {
  return panels?.find((panel): panel is PanelOf<K> => panel.kind === kind);
}
