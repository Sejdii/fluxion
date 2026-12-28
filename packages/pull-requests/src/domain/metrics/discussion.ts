import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { DELETED_ACCOUNT, isHuman, isHumanReviewer } from '#src/domain/metrics/human-reviewer.ts';
import type {
  FetchedPullRequest,
  PullRequestActivity,
  ReviewActivity,
} from '#src/domain/source/pull-request-source.ts';

export function prSize(pullRequest: PullRequestActivity): number {
  return pullRequest.additions + pullRequest.deletions;
}

export function humanComments(pullRequest: FetchedPullRequest, rule: AgentRule): ReviewActivity[] {
  const reviewBodies = pullRequest.reviews.filter((review) => review.hasBody);
  return [...pullRequest.comments, ...pullRequest.reviewComments, ...reviewBodies].filter((activity) =>
    isHuman(activity.actor, rule),
  );
}

export function commentCount(pullRequest: FetchedPullRequest, rule: AgentRule): number {
  return humanComments(pullRequest, rule).length;
}

export function reviewerLogins(pullRequest: FetchedPullRequest, rule: AgentRule): string[] {
  const responses = [...pullRequest.comments, ...pullRequest.reviewComments, ...pullRequest.reviews];
  const reviewers = responses.filter((activity) => isHumanReviewer(pullRequest, activity.actor, rule));
  return [...new Set(reviewers.map((activity) => activity.actor?.login ?? DELETED_ACCOUNT))];
}

export function reviewerCount(pullRequest: FetchedPullRequest, rule: AgentRule): number {
  return reviewerLogins(pullRequest, rule).length;
}
