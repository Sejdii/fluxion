export interface CommitShareView {
  kind: 'commitShare';
  countLabel: string;
  valueLabel: string;
}

export interface AgentShareView {
  kind: 'agentShare';
}

export type DrawnView = CommitShareView | AgentShareView;
