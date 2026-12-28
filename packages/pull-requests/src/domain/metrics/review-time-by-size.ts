import type { Coverage } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { isLowSample } from '@fluxion/insight';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import { reviewWaitingHours, totalReviewHours } from '#src/domain/metrics/review-time.ts';
import { summarize } from '@fluxion/insight';

const LOWER_EDGES = [0, 50, 200, 500, 1000] as const;

export type SizeMeasure = (pullRequest: PullRequestActivity) => number;

export interface DurationSummary {
  median: number | null;
  p90: number | null;
}

export interface SizeBin {
  lower: number;
  upper: number | null;
  n: number;
  waiting: DurationSummary;
  total: DurationSummary;
  lowSample?: true;
}

export interface SizedSample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export interface ReviewTimeBySize extends Coverage {
  n: number;
  bins: SizeBin[];
}

function durationsOf(hours: number[]): DurationSummary {
  return { median: summarize(hours, 'median') ?? null, p90: summarize(hours, 'p90') ?? null };
}

function binOf(pullRequests: PullRequestActivity[], measurement: Measurement) {
  const waiting = pullRequests.map((pullRequest) => reviewWaitingHours(pullRequest, measurement));
  const total = pullRequests.map((pullRequest) => totalReviewHours(pullRequest, measurement.schedule));
  return {
    n: pullRequests.length,
    waiting: durationsOf(waiting),
    total: durationsOf(total),
    ...(isLowSample(pullRequests.length) ? { lowSample: true as const } : {}),
  };
}

export function reviewTimeBySizeOf(
  sizeOf: SizeMeasure,
  { pullRequests, coverage }: SizedSample,
  measurement: Measurement,
): ReviewTimeBySize {
  const bins = LOWER_EDGES.map((lower, index) => {
    const upper = LOWER_EDGES[index + 1] ?? null;
    const inBin = pullRequests.filter((pullRequest) => {
      const size = sizeOf(pullRequest);
      return size >= lower && (upper === null || size < upper);
    });
    return { lower, upper, ...binOf(inBin, measurement) };
  });
  return { n: pullRequests.length, bins, ...coverage };
}
