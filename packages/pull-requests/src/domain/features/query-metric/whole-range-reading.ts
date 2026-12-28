import { WEEKDAYS_STATISTIC } from '@fluxion/insight';
import type { PullRequestMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { sampleDistributionOf } from '#src/domain/metrics/distribution.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PullRequestMetricResult } from '#src/domain/metrics/pull-request-result.ts';
import { DISTRIBUTION, REVIEW_TIME } from '#src/domain/metrics/registry.ts';
import { reviewTimeBySizeOf } from '#src/domain/metrics/review-time-by-size.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';
import { weekdayBreakdownOf } from '#src/domain/metrics/weekday-breakdown.ts';

type Reading = Pick<PullRequestMetricResult, 'unit' | 'distribution' | 'reviewTimeBySize' | 'weekdayBreakdown'>;

export interface WholeRangeReading {
  readsAgents?: true;
  read(sample: Sample, measurement: Measurement): Reading;
}

export function wholeRangeReadingOf(
  { distribution, reviewTimeBySize, weekdayBreakdown }: PullRequestMetricDefinition,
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
  if (statistic === WEEKDAYS_STATISTIC && weekdayBreakdown) {
    return {
      readsAgents: true,
      read: (sample, measurement) => ({
        weekdayBreakdown: weekdayBreakdownOf(weekdayBreakdown, sample, measurement),
      }),
    };
  }
  return undefined;
}
