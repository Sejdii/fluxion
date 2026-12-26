import type { PullRequestMetricDefinition } from '../../metrics/definitions/types.js';
import { sampleDistributionOf } from '../../metrics/distribution.js';
import type { Measurement } from '../../metrics/measurement.js';
import type { PullRequestMetricResult } from '../../metrics/pull-request-result.js';
import { DISTRIBUTION, REVIEW_TIME } from '../../metrics/registry.js';
import { reviewTimeBySizeOf } from '../../metrics/review-time-by-size.js';
import type { Sample } from '../../metrics/pull-request-summary.js';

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
