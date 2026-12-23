import type { PullRequestActivity, FetchedPullRequest } from '../source/pull-request-source.js';
import type { AgentIdentity } from '../agent-list.js';
import type { MetricOption } from './metric-option.js';

export const ONLY_AUTHOR: MetricOption = {
  name: 'onlyAuthor',
  flag: '--only-author',
  help: 'count just the pull requests an agent account opened',
};

export interface AgentRule {
  isAgent(identity: AgentIdentity): boolean;
  onlyAuthor: boolean;
}

export interface AgentTally {
  agent: number;
  judged: number;
  unjudged: number;
}

const PERCENT = 100;
const DECIMALS = 10;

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
  return judged === 0 ? null : Math.round((agent / judged) * PERCENT * DECIMALS) / DECIMALS;
}
