import type { WorkingCalendar } from '@fluxion/insight';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';

export interface Measurement {
  calendar: WorkingCalendar;
  agents: AgentRule;
}

export type PullRequestMeasure = (pullRequest: PullRequestActivity, measurement: Measurement) => number;
