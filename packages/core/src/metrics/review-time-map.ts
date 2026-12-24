import { displayName, type PullRequestActivity, type RepositoryRef } from '../source/pull-request-source.js';
import type { PeriodBucket } from '../calendar/periods.js';
import { humanComments } from './discussion.js';
import {
  hoursSinceReady,
  readyForReviewAt,
  reviewCompletionHours,
  reviewWaitingHours,
  totalReviewHours,
} from './review-time.js';
import { summarize } from './statistics.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';

export interface ReviewTimeMapPoint {
  repository: string;
  number: number;
  url: string;
  period: string;
  waitingHours: number;
  completionHours: number | null;
  totalHours: number;
  comments: number;
  commentOffsets: number[];
}

export interface ReviewTimeMedians {
  waiting: number | null;
  completion: number | null;
}

export interface ReviewTimeMap {
  points: ReviewTimeMapPoint[];
  median: ReviewTimeMedians;
  periodMedians: Record<string, ReviewTimeMedians>;
}

export interface ReviewTimeMapInput {
  buckets: PeriodBucket<PullRequestActivity>[];
  locations: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  schedule?: WorkSchedule | undefined;
}

function urlOf({ host, owner, name }: RepositoryRef, number: number): string {
  return `https://${host}/${owner}/${name}/pull/${number}`;
}

function commentOffsetsOf(pullRequest: PullRequestActivity, schedule: WorkSchedule | undefined): number[] {
  const ready = Date.parse(readyForReviewAt(pullRequest));
  const merged = Date.parse(pullRequest.mergedAt);
  return humanComments(pullRequest)
    .map(({ at }) => at)
    .filter((at) => Date.parse(at) >= ready && Date.parse(at) <= merged)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .map((at) => hoursSinceReady(pullRequest, at, schedule));
}

function pointOf(
  pullRequest: PullRequestActivity,
  period: string,
  location: RepositoryRef,
  schedule: WorkSchedule | undefined,
): ReviewTimeMapPoint {
  return {
    repository: displayName(location),
    number: pullRequest.number,
    url: urlOf(location, pullRequest.number),
    period,
    waitingHours: reviewWaitingHours(pullRequest, schedule),
    completionHours: reviewCompletionHours(pullRequest, schedule),
    totalHours: totalReviewHours(pullRequest, schedule),
    comments: humanComments(pullRequest).length,
    commentOffsets: commentOffsetsOf(pullRequest, schedule),
  };
}

function mediansOf(points: ReviewTimeMapPoint[]): ReviewTimeMedians {
  return {
    waiting: summarize(
      points.map((point) => point.waitingHours),
      'median',
    ),
    completion: summarize(
      points.flatMap((point) => (point.completionHours === null ? [] : [point.completionHours])),
      'median',
    ),
  };
}

export function reviewTimeMapOf({ buckets, locations, schedule }: ReviewTimeMapInput): ReviewTimeMap {
  const points = buckets.flatMap((bucket) =>
    bucket.items.map((pullRequest) =>
      pointOf(pullRequest, bucket.label, locations.get(pullRequest) as RepositoryRef, schedule),
    ),
  );
  const periodMedians = Object.fromEntries(
    buckets
      .filter((bucket) => bucket.items.length > 0)
      .map((bucket) => [bucket.label, mediansOf(points.filter((point) => point.period === bucket.label))]),
  );
  return { points, median: mediansOf(points), periodMedians };
}
