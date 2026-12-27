import type { MetricRequest } from '../features/query-metric/query-metric.js';
import type { PullRequestMetricResult } from '../metrics/pull-request-result.js';

export interface MetricQuery extends MetricRequest {
  repos?: string[];
  migration?: string;
}

export interface MetricQueries {
  query(query: MetricQuery): Promise<PullRequestMetricResult>;
}
