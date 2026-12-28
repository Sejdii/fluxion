import { WEEKDAYS_STATISTIC } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { pullRequestMetrics } from '#src/domain/metrics/definitions/pull-request.ts';
import type { PullRequestMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { MetricInfo } from '#src/domain/metrics/metric-info.ts';
import { describedOptions, type MetricSummary } from '@fluxion/insight';
import { type DeclaredMetricOption } from '#src/domain/metrics/metric-option.ts';

export const DISTRIBUTION = 'distribution';
export const REVIEW_TIME = 'reviewTime';

type Declared = MetricInfo & { distribution?: unknown; reviewTimeBySize?: unknown; weekdayBreakdown?: unknown };

export function statisticsOf(declared: Declared): readonly string[] {
  const { statistics, distribution, reviewTimeBySize, weekdayBreakdown } = declared;
  return [
    ...statistics,
    ...(distribution ? [DISTRIBUTION] : []),
    ...(reviewTimeBySize ? [REVIEW_TIME] : []),
    ...(weekdayBreakdown ? [WEEKDAYS_STATISTIC] : []),
  ];
}

export function listMetrics(): MetricSummary[] {
  return pullRequestMetrics.map((definition) => ({
    family: definition.family,
    id: definition.id,
    description: definition.description,
    statistics: statisticsOf(definition),
  }));
}

export function listMetricsOf(family: string): MetricSummary[] {
  return listMetrics().filter((metric) => metric.family === family);
}

export function listMetricOptions(family: string): DeclaredMetricOption[] {
  return describedOptions(infosOf(family));
}

export function definitionsOf(family: string): PullRequestMetricDefinition[] {
  return pullRequestMetrics.filter((metric) => metric.family === family);
}

export function listFamilies(): string[] {
  return [...new Set(pullRequestMetrics.map((metric) => metric.family))];
}

export function chartCountOf(family: string): number {
  return definitionsOf(family).filter((metric) => !metric.panelOnly).length;
}

export function findMetric(family: string, id: string): PullRequestMetricDefinition | undefined {
  return pullRequestMetrics.find((metric) => metric.family === family && metric.id === id);
}

export function isInWorkingTime(family: string, id: string): boolean {
  return findMetric(family, id)?.inWorkingTime ?? false;
}

export interface MetricValue {
  metric: string;
  unit?: string;
  value?: number | undefined;
}

export function valuesOfPullRequest(
  family: string,
  pullRequest: PullRequestActivity,
  measurement: Measurement,
): MetricValue[] {
  return pullRequestMetrics
    .filter((definition) => definition.family === family && !(definition.panelOnly && definition.leftOutOfExplain))
    .map((definition) => {
      const value = definition.calculate([pullRequest], definition.statistics[0], measurement);
      return definition.unit
        ? { metric: definition.id, unit: definition.unit, value }
        : { metric: definition.id, value };
    });
}

export function infosOf(family: string): MetricInfo[] {
  return pullRequestMetrics.filter((metric) => metric.family === family);
}
