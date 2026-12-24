import type { AgentRule } from './agent-prs.js';
import type { Actor, FetchedPullRequest } from '../source/pull-request-source.js';

export const DELETED_ACCOUNT = '(deleted account)';

export function isHuman(actor: Actor, { isAgent }: AgentRule): boolean {
  return actor === null || (!actor.isBot && !isAgent({ login: actor.login }));
}

export function isHumanReviewer(
  pullRequest: Pick<FetchedPullRequest, 'author'>,
  actor: Actor,
  rule: AgentRule,
): boolean {
  if (!isHuman(actor, rule)) return false;
  return actor === null || actor.login !== pullRequest.author?.login;
}
