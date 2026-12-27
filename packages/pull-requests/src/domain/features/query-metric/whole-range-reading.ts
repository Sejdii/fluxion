import type { PullRequestMetricDefinition } from '../../metrics/definitions/types.ts';
import { sampleDistributionOf } from '../../metrics/distribution.ts';
import type { Measurement } from '../../metrics/measurement.ts';
import type { PullRequestMetricResult } from '../../metrics/pull-request-result.ts';
import { DISTRIBUTION, REVIEW_TIME } from '../../metrics/registry.ts';
import { reviewTimeBySizeOf } from '../../metrics/review-time-by-size.ts';
import type { Sample } from '../../metrics/pull-request-summary.ts';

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
