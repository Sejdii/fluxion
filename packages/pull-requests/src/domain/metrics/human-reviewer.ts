import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import type { Actor, FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';

export const DELETED_ACCOUNT = '(deleted account)';

export function isHuman(actor: Actor, { isAgent, includeAgents }: AgentRule): boolean {
  if (actor === null) return true;
  return isAgent({ login: actor.login }) ? includeAgents : !actor.isBot;
}

export function isHumanReviewer(
  pullRequest: Pick<FetchedPullRequest, 'author'>,
  actor: Actor,
  rule: AgentRule,
): boolean {
  if (!isHuman(actor, rule)) return false;
  return actor === null || actor.login !== pullRequest.author?.login;
}
