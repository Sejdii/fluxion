import type { MetricRequest } from '../features/query-metric/query-metric.js';
import { sprintOfPeriod, type SprintSetting } from '@fluxion/insight';
import type { PullRequestMetricResult } from '../metrics/pull-request-result.js';

export interface MetricQuery extends MetricRequest {
  repos?: string[];
  migration?: string;
}

export interface MetricQueries {
  query(query: MetricQuery): Promise<PullRequestMetricResult>;
}

export async function withSprint<Query extends MetricRequest>(setting: SprintSetting, query: Query): Promise<Query> {
  const sprint = await sprintOfPeriod(setting, query.period);
  return sprint ? { ...query, sprint } : query;
}
