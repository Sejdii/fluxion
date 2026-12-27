import type { WorkSchedule } from '@fluxion/insight';
import type { AgentRule } from './agent-prs.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}
