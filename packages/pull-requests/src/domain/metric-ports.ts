import type { AgentListSetting } from '@fluxion/people';
import type { PublicHolidays } from '@fluxion/insight';
import type { HistoryPorts } from '#src/domain/repositories/selected-history.ts';

export interface MetricPorts extends HistoryPorts {
  publicHolidays: PublicHolidays;
  agentList?: Pick<AgentListSetting, 'get'>;
}
