import type { Coverage } from '../repositories/migration-coverage.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { isLowSample } from './low-sample.js';
import { workingDayHours } from '../calendar/work-schedule.js';
import type { Measurement } from './measurement.js';

const HOUR_EDGES = [1, 4, 8] as const;
const DAY_EDGES = [1, 2, 5] as const;

export interface DistributionBin {
  lower: number;
  upper: number | null;
  count: number;
}

export interface Distribution extends Coverage {
  n: number;
  bins: DistributionBin[];
  lowSample?: true;
}

export type DistributionMeasure = (pullRequest: PullRequestActivity, measurement: Measurement) => number;

export interface DistributionSample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export function sampleDistributionOf(
  measure: DistributionMeasure,
  { pullRequests, coverage }: DistributionSample,
  measurement: Measurement,
): Distribution {
  return distributionOf(
    pullRequests.map((pullRequest) => measure(pullRequest, measurement)),
    coverage,
    workingDayHours(measurement.schedule),
  );
}

function binEdgesInHours(dayHours: number): number[] {
  return [0, ...HOUR_EDGES.filter((edge) => edge < dayHours), ...DAY_EDGES.map((days) => days * dayHours)];
}

function distributionOf(hours: number[], coverage: Coverage, dayHours: number): Distribution {
  const edges = binEdgesInHours(dayHours);
  const bins = edges.map((lower, index) => {
    const upper = edges[index + 1] ?? null;
    const count = hours.filter((value) => value >= lower && (upper === null || value < upper)).length;
    return { lower, upper, count };
  });
  const lowSample = isLowSample(hours.length) && !coverage.noCountedDays;
  return { n: hours.length, bins, ...coverage, ...(lowSample ? { lowSample: true as const } : {}) };
}
