import type { WorkSchedule } from '@fluxion/insight';
import type { AgentRule } from './agent-prs.ts';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}
