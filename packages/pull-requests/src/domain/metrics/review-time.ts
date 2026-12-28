import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { DELETED_ACCOUNT, isHumanReviewer } from '#src/domain/metrics/human-reviewer.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import { workingHoursBetween, type WorkSchedule } from '@fluxion/insight';
import type {
  FetchedPullRequest,
  PullRequestActivity,
  ReviewActivity,
} from '#src/domain/source/pull-request-source.ts';

const MS_PER_HOUR = 60 * 60 * 1000;

export type FirstResponse = { kind: 'human'; by: string; at: string } | { kind: 'merge'; at: string };

export function readyForReviewAt(pullRequest: FetchedPullRequest): string {
  const [firstDraftEvent] = pullRequest.draftEvents;
  return firstDraftEvent?.kind === 'ready_for_review' ? firstDraftEvent.at : pullRequest.createdAt;
}

function firstHumanResponse(pullRequest: FetchedPullRequest, rule: AgentRule): ReviewActivity | undefined {
  const ready = Date.parse(readyForReviewAt(pullRequest));
  const merged = pullRequest.mergedAt === null ? Infinity : Date.parse(pullRequest.mergedAt);
  const [first] = [...pullRequest.comments, ...pullRequest.reviews]
    .filter((activity) => isHumanReviewer(pullRequest, activity.actor, rule))
    .filter((activity) => Date.parse(activity.at) >= ready && Date.parse(activity.at) < merged)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return first;
}

export function firstResponseOf(pullRequest: FetchedPullRequest, rule: AgentRule): FirstResponse | null {
  const first = firstHumanResponse(pullRequest, rule);
  if (first) return { kind: 'human', by: first.actor?.login ?? DELETED_ACCOUNT, at: first.at };
  return pullRequest.mergedAt === null ? null : { kind: 'merge', at: pullRequest.mergedAt };
}

function hoursBetween(start: string, end: string, schedule: WorkSchedule | undefined): number {
  return schedule ? workingHoursBetween(schedule, start, end) : (Date.parse(end) - Date.parse(start)) / MS_PER_HOUR;
}

export function reviewWaitingHours(pullRequest: PullRequestActivity, { agents, schedule }: Measurement): number {
  return hoursBetween(
    readyForReviewAt(pullRequest),
    firstHumanResponse(pullRequest, agents)?.at ?? pullRequest.mergedAt,
    schedule,
  );
}

export function totalReviewHours(pullRequest: PullRequestActivity, schedule?: WorkSchedule): number {
  return hoursBetween(readyForReviewAt(pullRequest), pullRequest.mergedAt, schedule);
}

export function reviewCompletionHours(
  pullRequest: PullRequestActivity,
  { agents, schedule }: Measurement,
): number | undefined {
  const first = firstHumanResponse(pullRequest, agents);
  return first ? hoursBetween(first.at, pullRequest.mergedAt, schedule) : undefined;
}

export function hoursSinceReady(pullRequest: PullRequestActivity, at: string, schedule?: WorkSchedule): number {
  return hoursBetween(readyForReviewAt(pullRequest), at, schedule);
}
