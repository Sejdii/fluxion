import type { WorkSchedule } from '../calendar/work-schedule.js';
import type { AgentRule } from './agent-prs.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}
