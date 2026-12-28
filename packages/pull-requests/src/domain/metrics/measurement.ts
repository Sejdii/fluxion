import type { WorkingCalendar } from '@fluxion/insight';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';

export interface Measurement {
  calendar: WorkingCalendar;
  agents: AgentRule;
}
