import type { FetchedPullRequest } from '../source/pull-request-source.js';
import { firstResponseOf } from './review-time.js';

const PERCENT = 100;
const DECIMALS = 10;

export function isCommented(pullRequest: FetchedPullRequest): boolean {
  return firstResponseOf(pullRequest)?.kind === 'human';
}

export function commentedCount(pullRequests: FetchedPullRequest[]): number {
  return pullRequests.filter(isCommented).length;
}

export function commentedShare(pullRequests: FetchedPullRequest[]): number | null {
  if (pullRequests.length === 0) return null;
  return Math.round((commentedCount(pullRequests) / pullRequests.length) * PERCENT * DECIMALS) / DECIMALS;
}
