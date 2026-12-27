import type { AgentListSetting } from '@fluxion/people';
import type { HistoryPorts } from './repositories/selected-history.ts';

export interface MetricPorts extends HistoryPorts {
  agentList?: Pick<AgentListSetting, 'get'>;
}
