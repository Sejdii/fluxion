import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { isHumanReviewer } from '#src/domain/metrics/human-reviewer.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import { workingHoursBetween, type WorkingCalendar } from '@fluxion/insight';
import type {
  FetchedPullRequest,
  PullRequestActivity,
  ReviewActivity,
} from '#src/domain/source/pull-request-source.ts';

export type FirstResponse =
  { kind: 'human'; by: string; at: string } | { kind: 'merge'; at: string } | { kind: 'none' };

export function readyForReviewAt(pullRequest: FetchedPullRequest): string {
  const [firstDraftEvent] = pullRequest.draftEvents;
  return firstDraftEvent?.kind === 'ready_for_review' ? firstDraftEvent.at : pullRequest.createdAt;
}

function firstHumanResponse(pullRequest: FetchedPullRequest, rule: AgentRule): ReviewActivity | undefined {
  const ready = Date.parse(readyForReviewAt(pullRequest));
  const merged = pullRequest.state === 'merged' ? Date.parse(pullRequest.mergedAt) : Infinity;
  const [first] = [...pullRequest.comments, ...pullRequest.reviews]
    .filter((activity) => isHumanReviewer(pullRequest, activity.actor, rule))
    .filter((activity) => Date.parse(activity.at) >= ready && Date.parse(activity.at) < merged)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return first;
}

export function firstResponseOf(pullRequest: FetchedPullRequest, rule: AgentRule): FirstResponse {
  const first = firstHumanResponse(pullRequest, rule);
  if (first) return { kind: 'human', by: first.actor.name, at: first.at };
  return pullRequest.state === 'merged' ? { kind: 'merge', at: pullRequest.mergedAt } : { kind: 'none' };
}

export function reviewWaitingHours(pullRequest: PullRequestActivity, { agents, calendar }: Measurement): number {
  const respondedAt = firstHumanResponse(pullRequest, agents)?.at ?? pullRequest.mergedAt;
  return workingHoursBetween(calendar, readyForReviewAt(pullRequest), respondedAt);
}

export function totalReviewHours(pullRequest: PullRequestActivity, calendar: WorkingCalendar): number {
  return workingHoursBetween(calendar, readyForReviewAt(pullRequest), pullRequest.mergedAt);
}

export function reviewCompletionHours(
  pullRequest: PullRequestActivity,
  { agents, calendar }: Measurement,
): number | undefined {
  const first = firstHumanResponse(pullRequest, agents);
  return first ? workingHoursBetween(calendar, first.at, pullRequest.mergedAt) : undefined;
}

export function hoursSinceReady(pullRequest: PullRequestActivity, at: string, calendar: WorkingCalendar): number {
  return workingHoursBetween(calendar, readyForReviewAt(pullRequest), at);
}
