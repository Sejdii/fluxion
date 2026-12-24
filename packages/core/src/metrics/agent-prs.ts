import type { PullRequestActivity, FetchedPullRequest } from '../source/pull-request-source.js';
import type { AgentIdentity } from '../agent-list.js';
import type { MetricOption } from './metric-option.js';
import { percentShare } from './percent-share.js';

export const ONLY_AUTHOR: MetricOption = {
  name: 'onlyAuthor',
  help: 'count just the pull requests an agent account opened',
};

export const INCLUDE_AGENTS: MetricOption = {
  name: 'includeAgents',
  help: 'count the accounts on the agent list as human reviewers',
};

export interface AgentRule {
  isAgent(identity: AgentIdentity): boolean;
  onlyAuthor: boolean;
  includeAgents: boolean;
}

export interface AgentTally {
  agent: number;
  judged: number;
  unjudged: number;
}

export function isOpenedByAgent({ author }: FetchedPullRequest, { isAgent }: AgentRule): boolean {
  return author !== null && isAgent({ login: author.login });
}

export function isAgentPr(pullRequest: FetchedPullRequest, rule: AgentRule): boolean | null {
  if (isOpenedByAgent(pullRequest, rule)) return true;
  if (rule.onlyAuthor) return false;
  return pullRequest.commitAuthors?.some(rule.isAgent) ?? null;
}

export function agentTally(pullRequests: PullRequestActivity[], rule: AgentRule): AgentTally {
  const answers = pullRequests.map((pullRequest) => isAgentPr(pullRequest, rule));
  const unjudged = answers.filter((answer) => answer === null).length;
  return { agent: answers.filter(Boolean).length, judged: answers.length - unjudged, unjudged };
}

export function agentShare({ agent, judged }: AgentTally): number | null {
  return percentShare(agent, judged);
}
