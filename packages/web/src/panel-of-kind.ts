import type { NoticePanel, Panel, PullRequestPanel } from '@fluxion/core';

type DrawnPanel = NoticePanel | PullRequestPanel;

export type Kind = DrawnPanel['kind'];

export type PanelOf<K extends Kind> = Extract<DrawnPanel, { kind: K }>;

export function panelOfKind<K extends Kind>(panels: readonly Panel[] | undefined, kind: K): PanelOf<K> | undefined {
  return panels?.find((panel): panel is PanelOf<K> => panel.kind === kind);
}
