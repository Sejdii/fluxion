import { agentMatcher, NO_AGENT_CHANGES, type AgentListSetting } from './agent-list.js';
import type { AgentRule } from './metrics/agent-prs.js';
import type { MetricOptions } from './metrics/metric-option.js';

export async function agentRuleOf(
  setting: Pick<AgentListSetting, 'get'> | undefined,
  options: Pick<MetricOptions, 'onlyAuthor' | 'includeAgents'> = {},
): Promise<AgentRule> {
  return {
    isAgent: agentMatcher((await setting?.get()) ?? NO_AGENT_CHANGES),
    onlyAuthor: options.onlyAuthor === true,
    includeAgents: options.includeAgents === true,
  };
}
