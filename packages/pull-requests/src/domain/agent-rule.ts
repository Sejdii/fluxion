import { agentMatcher, NO_AGENT_CHANGES, type AgentListSetting } from '@fluxion/people';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import type { MetricOptions } from '#src/domain/metrics/metric-option.ts';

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
