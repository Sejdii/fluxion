import { percentShare, type MetricOptions } from '@fluxion/insight';
import { agentMatcher, NO_AGENT_CHANGES, type AgentIdentity, type AgentListSetting } from '@fluxion/people';
import type { CommitActivity } from '#src/domain/git-history-source.ts';

export interface AgentRule {
  isAgent(identity: AgentIdentity): boolean;
  onlyAuthor: boolean;
}

export async function agentRuleOf(
  setting: Pick<AgentListSetting, 'get'> | undefined,
  options: MetricOptions = {},
): Promise<AgentRule> {
  return {
    isAgent: agentMatcher((await setting?.get()) ?? NO_AGENT_CHANGES),
    onlyAuthor: options['onlyAuthor'] === true,
  };
}

const GITHUB_NOREPLY = /^(?:\d+\+)?([^@]+)@users\.noreply\.github\.com$/i;

function isAgentEmail(email: string, { isAgent }: AgentRule): boolean {
  return isAgent({ email, login: GITHUB_NOREPLY.exec(email)?.[1] ?? null });
}

export function agentCommitCount(commits: readonly CommitActivity[], rule: AgentRule): number {
  return commits.filter(({ authorEmail, coAuthorEmails }) => {
    const emails = rule.onlyAuthor ? [authorEmail] : [authorEmail, ...coAuthorEmails];
    return emails.some((email) => isAgentEmail(email, rule));
  }).length;
}

export function agentCommitShare(commits: readonly CommitActivity[], rule: AgentRule): number | null {
  return percentShare(agentCommitCount(commits, rule), commits.length);
}

export function agentCommitDetail(commits: readonly CommitActivity[], rule: AgentRule): string | undefined {
  return commits.length === 0 ? undefined : `${agentCommitCount(commits, rule)} of ${commits.length} commits`;
}
