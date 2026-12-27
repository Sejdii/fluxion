import {
  listFamilies as listPullRequestFamilies,
  listMetricOptions as listPullRequestMetricOptions,
  listMetricsOf as listPullRequestMetricsOf,
  type MetricQuery,
  type PullRequestMetricResult,
  type PullRequestMetricRow,
} from '@fluxion/pull-requests';
import {
  listGitHistoryMetricOptions,
  listGitHistoryMetrics,
  type GitMetricResult,
  type GitMetricRow,
} from '@fluxion/git-history';
import type { DeclaredMetricOption, MetricOption, MetricOptions, MetricSummary } from '@fluxion/insight';

const GIT_HISTORY = 'git';

export interface CommandMetricResult extends PullRequestMetricResult, GitMetricResult {
  rows: (PullRequestMetricRow & GitMetricRow)[];
}

export interface FamilyQueries {
  query(query: MetricQuery): Promise<CommandMetricResult>;
}

export function listFamilies(): string[] {
  return [...listPullRequestFamilies(), GIT_HISTORY];
}

export function listMetricsOf(family: string): MetricSummary[] {
  return family === GIT_HISTORY ? listGitHistoryMetrics() : listPullRequestMetricsOf(family);
}

export function listMetricOptions(family: string): DeclaredMetricOption[] {
  return family === GIT_HISTORY ? listGitHistoryMetricOptions() : listPullRequestMetricOptions(family);
}

export function optionsFrom(declared: readonly MetricOption[], parsed: MetricOptions): MetricOptions {
  const given = declared.map(({ name }) => [name, parsed[name]] as const);
  return Object.fromEntries(given.filter(([, value]) => value !== undefined));
}
