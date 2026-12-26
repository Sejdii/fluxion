import type { NoticePanel, Panel, PullRequestMetricPanel, PullRequestPanel } from '@fluxion/core';

type DrawnPanel = NoticePanel | PullRequestPanel | PullRequestMetricPanel;

export type ResultKind = (NoticePanel | PullRequestPanel)['kind'];

export type MetricKind = PullRequestMetricPanel['kind'];

export type Kind = ResultKind | MetricKind;

export type PanelOf<K extends Kind> = Extract<DrawnPanel, { kind: K }>;

export function panelOfKind<K extends Kind>(panels: readonly Panel[] | undefined, kind: K): PanelOf<K> | undefined {
  return panels?.find((panel): panel is PanelOf<K> => panel.kind === kind);
}
