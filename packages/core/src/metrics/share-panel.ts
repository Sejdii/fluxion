import type { QueryPeriod } from '../calendar/range.js';
import type { PeriodBucket } from '../calendar/periods.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import type { Judgement } from './presentation.js';
import type { Measurement } from './measurement.js';
import type { PanelMetricDefinition, SharePanelWording } from './definitions/types.js';
import { summaryOf, type Sample, type SampleSummary } from './sample-summary.js';
import { trendOf, type Trend, type TrendRow } from './trend.js';
import type { Coverage } from '../repositories/migration-coverage.js';

export interface SharePanelSummary extends SampleSummary<'share'> {
  part: number;
}

export interface SharePanelRow extends SharePanelSummary {
  period: string;
  inProgress?: true;
}

export interface SharePanel extends SharePanelWording {
  presentation: Judgement;
  rows: SharePanelRow[];
  singleValue: SharePanelSummary;
  trend: Trend;
}

export interface SharePanelInput {
  definition: PanelMetricDefinition;
  buckets: PeriodBucket<PullRequestActivity>[];
  selected: Sample;
  coverageOf(span: PeriodBucket<PullRequestActivity>['span']): Coverage;
  period: QueryPeriod;
  measurement: Measurement;
}

function summarized(definition: PanelMetricDefinition, sample: Sample, measurement: Measurement): SharePanelSummary {
  return {
    ...summaryOf(definition, sample, ['share' as const], measurement),
    part: definition.sharePanel.partCount(sample.pullRequests, measurement),
  };
}

export function sharePanelOf({
  definition,
  buckets,
  selected,
  coverageOf,
  period,
  measurement,
}: SharePanelInput): SharePanel {
  const rows = buckets.map((bucket): SharePanelRow => {
    const row = {
      period: bucket.label,
      ...summarized(definition, { pullRequests: bucket.items, coverage: coverageOf(bucket.span) }, measurement),
    };
    return bucket.inProgress ? { ...row, inProgress: true } : row;
  });
  return {
    ...definition.sharePanel.wording(measurement),
    presentation: definition.sharePanel.judgement,
    rows,
    singleValue: summarized(definition, selected, measurement),
    trend: trendOf(rows as TrendRow[], 'share', period),
  };
}
