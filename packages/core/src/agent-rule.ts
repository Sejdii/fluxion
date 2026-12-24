import { agentMatcher, NO_AGENT_CHANGES, type AgentListSetting } from './agent-list.js';
import { INCLUDE_AGENTS, ONLY_AUTHOR, type AgentRule } from './metrics/agent-prs.js';
import type { MetricOptions } from './metrics/metric-option.js';

export async function agentRuleOf(
  setting: Pick<AgentListSetting, 'get'> | undefined,
  options: MetricOptions = {},
): Promise<AgentRule> {
  return {
    isAgent: agentMatcher((await setting?.get()) ?? NO_AGENT_CHANGES),
    onlyAuthor: options[ONLY_AUTHOR.name] === true,
    includeAgents: options[INCLUDE_AGENTS.name] === true,
  };
}
