import type { QueryPeriod } from '../calendar/range.js';
import type { PeriodBucket } from '../calendar/periods.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { commentedCount } from './commented-prs.js';
import type { MetricDefinition } from './registry.js';
import { summaryOf, type Sample, type SampleSummary } from './sample-summary.js';
import { trendOf, type Trend, type TrendRow } from './trend.js';
import type { WorkSchedule } from './work-schedule.js';
import type { Coverage } from '../repositories/migration-coverage.js';

export interface CommentedPrsSummary extends SampleSummary<'share'> {
  commented: number;
}

export interface CommentedPrsRow extends CommentedPrsSummary {
  period: string;
  inProgress?: true;
}

export interface CommentedPrs {
  rows: CommentedPrsRow[];
  singleValue: CommentedPrsSummary;
  trend: Trend;
}

export interface CommentedPrsInput {
  definition: MetricDefinition;
  buckets: PeriodBucket<PullRequestActivity>[];
  selected: Sample;
  coverageOf(span: PeriodBucket<PullRequestActivity>['span']): Coverage;
  period: QueryPeriod;
  schedule: WorkSchedule | undefined;
}

function summarized(definition: MetricDefinition, sample: Sample, schedule: WorkSchedule | undefined) {
  return {
    ...summaryOf(definition, sample, ['share' as const], schedule),
    commented: commentedCount(sample.pullRequests),
  };
}

export function commentedPrsOf({
  definition,
  buckets,
  selected,
  coverageOf,
  period,
  schedule,
}: CommentedPrsInput): CommentedPrs {
  const rows = buckets.map((bucket): CommentedPrsRow => {
    const row = {
      period: bucket.label,
      ...summarized(definition, { pullRequests: bucket.items, coverage: coverageOf(bucket.span) }, schedule),
    };
    return bucket.inProgress ? { ...row, inProgress: true } : row;
  });
  return {
    rows,
    singleValue: summarized(definition, selected, schedule),
    trend: trendOf(rows as TrendRow[], 'share', period),
  };
}
