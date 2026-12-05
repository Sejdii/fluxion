import type { Coverage } from '../repositories/migration-coverage.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { isLowSample } from './low-sample.js';
import type { WorkSchedule } from './work-schedule.js';

const BIN_EDGES_IN_HOURS = [0, 1, 4, 8, 24, 48, 120] as const;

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

export type DistributionMeasure = (pullRequest: PullRequestActivity, schedule?: WorkSchedule) => number;

export interface DistributionSample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export function sampleDistributionOf(
  measure: DistributionMeasure,
  { pullRequests, coverage }: DistributionSample,
  schedule?: WorkSchedule,
): Distribution {
  return distributionOf(
    pullRequests.map((pullRequest) => measure(pullRequest, schedule)),
    coverage,
  );
}

export function distributionOf(hours: number[], coverage: Coverage): Distribution {
  const bins = BIN_EDGES_IN_HOURS.map((lower, index) => {
    const upper = BIN_EDGES_IN_HOURS[index + 1] ?? null;
    const count = hours.filter((value) => value >= lower && (upper === null || value < upper)).length;
    return { lower, upper, count };
  });
  const lowSample = isLowSample(hours.length) && !coverage.noCountedDays;
  return { n: hours.length, bins, ...coverage, ...(lowSample ? { lowSample: true as const } : {}) };
}
