import type { AgentListSetting } from '@fluxion/people';
import type { HistoryPorts } from './repositories/selected-history.js';

export interface MetricPorts extends HistoryPorts {
  agentList?: Pick<AgentListSetting, 'get'>;
}
