import type { PullRequestActivity } from '../source/pull-request-source.js';
import { gitMetrics } from './definitions/git.js';
import { pullRequestMetrics } from './definitions/pull-request.js';
import type { PullRequestMetricDefinition } from './definitions/types.js';
import type { Measurement } from './measurement.js';
import type { MetricInfo } from './metric-info.js';
import { describedOptions } from '@fluxion/insight';
import { type DeclaredMetricOption } from './metric-option.js';

export const DISTRIBUTION = 'distribution';
export const REVIEW_TIME = 'reviewTime';

export interface MetricSummary {
  family: string;
  id: string;
  description: string;
  statistics: readonly string[];
}

type Declared = MetricInfo & { distribution?: unknown; reviewTimeBySize?: unknown };

export function statisticsOf({ statistics, distribution, reviewTimeBySize }: Declared): readonly string[] {
  return [...statistics, ...(distribution ? [DISTRIBUTION] : []), ...(reviewTimeBySize ? [REVIEW_TIME] : [])];
}

const allMetrics: readonly MetricInfo[] = [...pullRequestMetrics, ...gitMetrics];

export function listMetrics(): MetricSummary[] {
  return allMetrics.map((definition) => ({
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
  return [...new Set(allMetrics.map((metric) => metric.family))];
}

export function chartCountOf(family: string): number {
  const pullRequestCharts = definitionsOf(family).filter((metric) => !metric.panelOnly).length;
  return pullRequestCharts + gitMetrics.filter((metric) => metric.family === family).length;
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
  value: number | null;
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
  return allMetrics.filter((metric) => metric.family === family);
}
