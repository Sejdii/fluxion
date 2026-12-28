import { displayName, type PullRequestActivity, type RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import type { PeriodBucket } from '@fluxion/insight';
import { humanComments } from '#src/domain/metrics/discussion.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import {
  hoursSinceReady,
  readyForReviewAt,
  reviewCompletionHours,
  reviewWaitingHours,
  totalReviewHours,
} from '#src/domain/metrics/review-time.ts';
import { summarize } from '@fluxion/insight';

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
  measurement: Measurement;
}

function urlOf({ host, owner, name }: RepositoryRef, number: number): string {
  return `https://${host}/${owner}/${name}/pull/${number}`;
}

function commentOffsetsOf(pullRequest: PullRequestActivity, { agents, schedule }: Measurement): number[] {
  const ready = Date.parse(readyForReviewAt(pullRequest));
  const merged = Date.parse(pullRequest.mergedAt);
  return humanComments(pullRequest, agents)
    .map(({ at }) => at)
    .filter((at) => Date.parse(at) >= ready && Date.parse(at) <= merged)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .map((at) => hoursSinceReady(pullRequest, at, schedule));
}

function pointOf(
  pullRequest: PullRequestActivity,
  period: string,
  location: RepositoryRef,
  measurement: Measurement,
): ReviewTimeMapPoint {
  const { agents, schedule } = measurement;
  return {
    repository: displayName(location),
    number: pullRequest.number,
    url: urlOf(location, pullRequest.number),
    period,
    waitingHours: reviewWaitingHours(pullRequest, measurement),
    completionHours: reviewCompletionHours(pullRequest, measurement),
    totalHours: totalReviewHours(pullRequest, schedule),
    comments: humanComments(pullRequest, agents).length,
    commentOffsets: commentOffsetsOf(pullRequest, measurement),
  };
}

function mediansOf(points: ReviewTimeMapPoint[]): ReviewTimeMedians {
  return {
    waiting:
      summarize(
        points.map((point) => point.waitingHours),
        'median',
      ) ?? null,
    completion:
      summarize(
        points.flatMap((point) => (point.completionHours === null ? [] : [point.completionHours])),
        'median',
      ) ?? null,
  };
}

export function reviewTimeMapOf({ buckets, locations, measurement }: ReviewTimeMapInput): ReviewTimeMap {
  const points = buckets.flatMap((bucket) =>
    bucket.items.map((pullRequest) =>
      pointOf(pullRequest, bucket.label, locations.get(pullRequest) as RepositoryRef, measurement),
    ),
  );
  const periodMedians = Object.fromEntries(
    buckets
      .filter((bucket) => bucket.items.length > 0)
      .map((bucket) => [bucket.label, mediansOf(points.filter((point) => point.period === bucket.label))]),
  );
  return { points, median: mediansOf(points), periodMedians };
}
