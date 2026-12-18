import { DELETED_ACCOUNT, isHuman, isHumanReviewer } from './human-reviewer.js';
import type { FetchedPullRequest, PullRequestActivity, ReviewActivity } from '../source/pull-request-source.js';

export function prSize(pullRequest: PullRequestActivity): number {
  return pullRequest.additions + pullRequest.deletions;
}

export function humanComments(pullRequest: FetchedPullRequest): ReviewActivity[] {
  const reviewBodies = pullRequest.reviews.filter((review) => review.hasBody);
  return [...pullRequest.comments, ...pullRequest.reviewComments, ...reviewBodies].filter((activity) =>
    isHuman(activity.actor),
  );
}

export function commentCount(pullRequest: FetchedPullRequest): number {
  return humanComments(pullRequest).length;
}

export function reviewerLogins(pullRequest: FetchedPullRequest): string[] {
  const responses = [...pullRequest.comments, ...pullRequest.reviewComments, ...pullRequest.reviews];
  const reviewers = responses.filter((activity) => isHumanReviewer(pullRequest, activity.actor));
  return [...new Set(reviewers.map((activity) => activity.actor?.login ?? DELETED_ACCOUNT))];
}

export function reviewerCount(pullRequest: FetchedPullRequest): number {
  return reviewerLogins(pullRequest).length;
}
