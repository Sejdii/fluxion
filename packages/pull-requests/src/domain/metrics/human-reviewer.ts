import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import type { Actor, FetchedPullRequest } from '#src/domain/source/pull-request-source.ts';

const DELETED_ACCOUNT = '(deleted account)';

export function actorName(actor: Actor): string {
  return actor === 'deleted' ? DELETED_ACCOUNT : actor.login;
}

export function isHuman(actor: Actor, { isAgent, includeAgents }: AgentRule): boolean {
  if (actor === 'deleted') return true;
  return isAgent({ login: actor.login }) ? includeAgents : !actor.isBot;
}

export function isHumanReviewer(
  pullRequest: Pick<FetchedPullRequest, 'author'>,
  actor: Actor,
  rule: AgentRule,
): boolean {
  if (!isHuman(actor, rule)) return false;
  if (actor === 'deleted' || pullRequest.author === 'deleted') return true;
  return actor.login !== pullRequest.author.login;
}
