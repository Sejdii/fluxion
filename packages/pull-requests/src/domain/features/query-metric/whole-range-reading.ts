import type { PullRequestMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { sampleDistributionOf } from '#src/domain/metrics/distribution.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PullRequestMetricResult } from '#src/domain/metrics/pull-request-result.ts';
import { DISTRIBUTION, REVIEW_TIME } from '#src/domain/metrics/registry.ts';
import { reviewTimeBySizeOf } from '#src/domain/metrics/review-time-by-size.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';

export interface WholeRangeReading {
  readsAgents?: true;
  read(
    sample: Sample,
    measurement: Measurement,
  ): Pick<PullRequestMetricResult, 'unit' | 'distribution' | 'reviewTimeBySize'>;
}

export function wholeRangeReadingOf(
  { distribution, reviewTimeBySize }: PullRequestMetricDefinition,
  statistic: string,
): WholeRangeReading | undefined {
  if (statistic === DISTRIBUTION && distribution) {
    return {
      read: (sample, measurement) => ({ distribution: sampleDistributionOf(distribution, sample, measurement) }),
    };
  }
  if (statistic === REVIEW_TIME && reviewTimeBySize) {
    return {
      readsAgents: true,
      read: (sample, measurement) => ({
        unit: 'hours',
        reviewTimeBySize: reviewTimeBySizeOf(reviewTimeBySize, sample, measurement),
      }),
    };
  }
  return undefined;
}
