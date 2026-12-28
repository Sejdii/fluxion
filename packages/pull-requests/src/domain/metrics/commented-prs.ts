import type { FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { firstResponseOf } from '#src/domain/metrics/review-time.ts';

export function isCommented(pullRequest: FetchedPullRequest, rule: AgentRule): boolean {
  return firstResponseOf(pullRequest, rule)?.kind === 'human';
}

export function commentedCount(pullRequests: FetchedPullRequest[], rule: AgentRule): number {
  return pullRequests.filter((pullRequest) => isCommented(pullRequest, rule)).length;
}
