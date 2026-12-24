import type { FetchedPullRequest } from '../source/pull-request-source.js';
import type { AgentRule } from './agent-prs.js';
import { firstResponseOf } from './review-time.js';

const PERCENT = 100;
const DECIMALS = 10;

export function isCommented(pullRequest: FetchedPullRequest, rule: AgentRule): boolean {
  return firstResponseOf(pullRequest, rule)?.kind === 'human';
}

export function commentedCount(pullRequests: FetchedPullRequest[], rule: AgentRule): number {
  return pullRequests.filter((pullRequest) => isCommented(pullRequest, rule)).length;
}

export function commentedShare(pullRequests: FetchedPullRequest[], rule: AgentRule): number | null {
  if (pullRequests.length === 0) return null;
  return Math.round((commentedCount(pullRequests, rule) / pullRequests.length) * PERCENT * DECIMALS) / DECIMALS;
}
