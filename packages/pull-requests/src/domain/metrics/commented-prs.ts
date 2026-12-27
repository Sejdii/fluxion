import type { FetchedPullRequest } from '../source/pull-request-source.ts';
import type { AgentRule } from './agent-prs.ts';
import { firstResponseOf } from './review-time.ts';

export function isCommented(pullRequest: FetchedPullRequest, rule: AgentRule): boolean {
  return firstResponseOf(pullRequest, rule)?.kind === 'human';
}

export function commentedCount(pullRequests: FetchedPullRequest[], rule: AgentRule): number {
  return pullRequests.filter((pullRequest) => isCommented(pullRequest, rule)).length;
}
