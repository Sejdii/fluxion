import type { WorkSchedule } from '@fluxion/insight';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}
