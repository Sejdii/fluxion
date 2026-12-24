import type { QueryPeriod } from '../calendar/range.js';
import type { PeriodBucket } from '../calendar/periods.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { commentedCount } from './commented-prs.js';
import { NEUTRAL_JUDGEMENT, type Judgement } from './presentation.js';
import type { Measurement } from './measurement.js';
import type { PanelMetricDefinition, PullRequestMetricDefinition } from './definitions/types.js';
import { summaryOf, type Sample, type SampleSummary } from './sample-summary.js';
import { trendOf, type Trend, type TrendRow } from './trend.js';
import type { SharePanelKind } from './view-kind.js';
import type { Coverage } from '../repositories/migration-coverage.js';

export interface CommentedPrsSummary extends SampleSummary<'share'> {
  commented: number;
}

export interface CommentedPrsRow extends CommentedPrsSummary {
  period: string;
  inProgress?: true;
}

export interface CommentedPrs {
  kind: SharePanelKind;
  presentation: Judgement;
  rows: CommentedPrsRow[];
  singleValue: CommentedPrsSummary;
  trend: Trend;
}

export interface CommentedPrsInput {
  definition: PanelMetricDefinition;
  buckets: PeriodBucket<PullRequestActivity>[];
  selected: Sample;
  coverageOf(span: PeriodBucket<PullRequestActivity>['span']): Coverage;
  period: QueryPeriod;
  measurement: Measurement;
}

function summarized(definition: PullRequestMetricDefinition, sample: Sample, measurement: Measurement) {
  return {
    ...summaryOf(definition, sample, ['share' as const], measurement),
    commented: commentedCount(sample.pullRequests, measurement.agents),
  };
}

export function commentedPrsOf({
  definition,
  buckets,
  selected,
  coverageOf,
  period,
  measurement,
}: CommentedPrsInput): CommentedPrs {
  const rows = buckets.map((bucket): CommentedPrsRow => {
    const row = {
      period: bucket.label,
      ...summarized(definition, { pullRequests: bucket.items, coverage: coverageOf(bucket.span) }, measurement),
    };
    return bucket.inProgress ? { ...row, inProgress: true } : row;
  });
  return {
    kind: definition.panelKind,
    presentation: NEUTRAL_JUDGEMENT,
    rows,
    singleValue: summarized(definition, selected, measurement),
    trend: trendOf(rows as TrendRow[], 'share', period),
  };
}
