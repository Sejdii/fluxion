import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import type { Actor } from '#src/domain/source/actor.ts';
import type { FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';

export function isHumanReviewer(
  pullRequest: Pick<FetchedPullRequest, 'author'>,
  actor: Actor,
  rule: AgentRule,
): boolean {
  return actor.countsAsHuman(rule) && !actor.isSameAccountAs(pullRequest.author);
}
