import type { Coverage } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { isLowSample } from '@fluxion/insight';
import { workingDayHours } from '@fluxion/insight';
import type { Measurement } from '#src/domain/metrics/measurement.ts';

const HOUR_EDGES = [1, 4, 8] as const;
const DAY_EDGES = [1, 2, 5] as const;

export interface DistributionBin {
  lower: number;
  upper?: number;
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
    workingDayHours(measurement.calendar.schedule),
  );
}

function binEdgesInHours(dayHours: number): number[] {
  return [0, ...HOUR_EDGES.filter((edge) => edge < dayHours), ...DAY_EDGES.map((days) => days * dayHours)];
}

function distributionOf(hours: number[], coverage: Coverage, dayHours: number): Distribution {
  const edges = binEdgesInHours(dayHours);
  const bins = edges.map((lower, index) => {
    const upper = edges[index + 1];
    const count = hours.filter((value) => value >= lower && (upper === undefined || value < upper)).length;
    return { lower, ...(upper === undefined ? {} : { upper }), count };
  });
  const lowSample = isLowSample(hours.length) && !coverage.noCountedDays;
  return { n: hours.length, bins, ...coverage, ...(lowSample ? { lowSample: true as const } : {}) };
}
