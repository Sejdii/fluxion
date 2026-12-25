import type { FetchedPullRequest } from '../source/pull-request-source.js';
import type { AgentRule } from './agent-prs.js';
import { firstResponseOf } from './review-time.js';

export function isCommented(pullRequest: FetchedPullRequest, rule: AgentRule): boolean {
  return firstResponseOf(pullRequest, rule)?.kind === 'human';
}

export function commentedCount(pullRequests: FetchedPullRequest[], rule: AgentRule): number {
  return pullRequests.filter((pullRequest) => isCommented(pullRequest, rule)).length;
}
