import type { CommitAuthor, PullRequestActivity, FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';
import type { AgentIdentity } from '@fluxion/people';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import { percentShare } from '@fluxion/insight';

export interface AgentRule {
  isAgent(identity: AgentIdentity): boolean;
  onlyAuthor: boolean;
  includeAgents: boolean;
}

export function isOpenedByAgent({ author }: FetchedPullRequest, rule: AgentRule): boolean {
  return author.isAgent(rule);
}

export function isAgentAuthor({ login, email }: CommitAuthor, { isAgent }: AgentRule): boolean {
  return isAgent({ login, email });
}

export type AgentPrAnswer = 'agent' | 'not-agent' | 'unknown';

export function agentPrAnswer(pullRequest: FetchedPullRequest, rule: AgentRule): AgentPrAnswer {
  if (isOpenedByAgent(pullRequest, rule)) return 'agent';
  if (rule.onlyAuthor) return 'not-agent';
  const { commitAuthors } = pullRequest;
  if (!commitAuthors) return 'unknown';
  return commitAuthors.some((author) => isAgentAuthor(author, rule)) ? 'agent' : 'not-agent';
}

export function agentTally(pullRequests: PullRequestActivity[], rule: AgentRule): AgentTally {
  const answers = pullRequests.map((pullRequest) => agentPrAnswer(pullRequest, rule));
  const unjudged = answers.filter((answer) => answer === 'unknown').length;
  const agent = answers.filter((answer) => answer === 'agent').length;
  return { agent, judged: answers.length - unjudged, unjudged };
}

export function agentShare({ agent, judged }: AgentTally): number | undefined {
  return percentShare(agent, judged);
}
