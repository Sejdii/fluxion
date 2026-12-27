import type { MetricRequest } from '../features/query-metric/query-metric.js';
import { sprintOfPeriod, type SprintSetting } from '@fluxion/insight';
import type { GitMetricResult, GitMetricRow } from '../metrics/git-result.js';
import type { PullRequestMetricResult, PullRequestMetricRow } from '../metrics/pull-request-result.js';

export interface MetricQuery extends MetricRequest {
  repos?: string[];
  migration?: string;
}

export interface CommandMetricResult extends PullRequestMetricResult, GitMetricResult {
  rows: (PullRequestMetricRow & GitMetricRow)[];
}

export interface MetricQueries {
  query(query: MetricQuery): Promise<CommandMetricResult>;
}

export async function withSprint<Query extends MetricRequest>(setting: SprintSetting, query: Query): Promise<Query> {
  const sprint = await sprintOfPeriod(setting, query.period);
  return sprint ? { ...query, sprint } : query;
}
