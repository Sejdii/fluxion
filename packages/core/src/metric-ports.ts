import type { AgentListSetting } from '@fluxion/people';
import type { HistoryPorts } from '@fluxion/pull-requests';

export interface MetricPorts extends HistoryPorts {
  agentList?: Pick<AgentListSetting, 'get'>;
}
