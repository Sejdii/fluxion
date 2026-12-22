import { agentMatcher, NO_AGENT_CHANGES, type AgentListSetting } from './agent-list.js';
import type { AgentRule } from './metrics/agent-prs.js';

export async function agentRuleOf(
  setting: Pick<AgentListSetting, 'get'> | undefined,
  onlyAuthor = false,
): Promise<AgentRule> {
  return { isAgent: agentMatcher((await setting?.get()) ?? NO_AGENT_CHANGES), onlyAuthor };
}
