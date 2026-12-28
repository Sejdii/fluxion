import type { CommitAuthor, PullRequestActivity, FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';
import type { AgentIdentity } from '@fluxion/people';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import { percentShare } from '@fluxion/insight';

export interface AgentRule {
  isAgent(identity: AgentIdentity): boolean;
  onlyAuthor: boolean;
  includeAgents: boolean;
}

export function isOpenedByAgent({ author }: FetchedPullRequest, { isAgent }: AgentRule): boolean {
  return author !== null && isAgent({ login: author.login });
}

export function isAgentAuthor({ login, email }: CommitAuthor, { isAgent }: AgentRule): boolean {
  return isAgent({ login: login ?? undefined, email });
}

export function isAgentPr(pullRequest: FetchedPullRequest, rule: AgentRule): boolean | null {
  if (isOpenedByAgent(pullRequest, rule)) return true;
  if (rule.onlyAuthor) return false;
  return pullRequest.commitAuthors?.some((author) => isAgentAuthor(author, rule)) ?? null;
}

export function agentTally(pullRequests: PullRequestActivity[], rule: AgentRule): AgentTally {
  const answers = pullRequests.map((pullRequest) => isAgentPr(pullRequest, rule));
  const unjudged = answers.filter((answer) => answer === null).length;
  return { agent: answers.filter(Boolean).length, judged: answers.length - unjudged, unjudged };
}

export function agentShare({ agent, judged }: AgentTally): number | undefined {
  return percentShare(agent, judged);
}
