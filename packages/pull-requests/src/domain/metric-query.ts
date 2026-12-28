import type { MetricRequest } from '#src/domain/features/query-metric/query-metric.ts';
import type { PullRequestMetricResult } from '#src/domain/metrics/pull-request-result.ts';

export interface MetricQuery extends MetricRequest {
  repos?: string[];
  migration?: string;
}

export interface MetricQueries {
  query(query: MetricQuery): Promise<PullRequestMetricResult>;
}
